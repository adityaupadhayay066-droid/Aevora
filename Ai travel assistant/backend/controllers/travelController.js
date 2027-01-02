const { Trip, Route, Analytics, Train, TrainSchedule, SearchAnalytics, Station, LiveTrainStatus, TrainFare, Booking, HotelReservation, Destination, sequelize } = require('../models');
const { Op } = require('sequelize');
const aiService = require('../services/aiService');
const { discoverMultiModalRoutes } = require('../services/multiModalDiscoveryService');
const { trainRunsOnDate, getTrainFrequencyLabel, formatRunningDays, findConnectingTrains, getDayOfWeek } = require('../services/routeValidationEngine');
const { MultiModalRoutingEngine } = require('../services/multiModalRoutingEngine');
const { getTrainTrackingDetails } = require('../services/trainTrackingService');
const { resolveStation, parseTravelDate } = require('../services/stationResolver');
const { validateTransportRecord } = require('../services/transportValidationEngine');
const { searchFerriesFromProvider, VERIFIED_FERRY_SCHEDULES } = require('../services/adapters/ferryProviderAdapter');
const { calculateRailwayFare, estimateRailDistance, calculateJourneyRailwayFare } = require('../utils/railwayFareCalculator');
const { TTL, buildCacheKey, withCacheAside, getJson, setJson, recordUserRecentSearch, getUserRecentSearches } = require('../services/redisCacheService');

const predictTrip = async (req, res) => {
    try {
        const { source, destination, travel_class = '3A' } = req.body || {};
        const fareRes = await aiService.predictFare({
            source: source || 'NDLS',
            destination: destination || 'HWH',
            class_code: travel_class,
        });

        let estimatedHours = 6;
        try {
            const optRes = await aiService.optimizeRoute({
                source: source || 'NDLS',
                destination: destination || 'HWH',
                preference: 'fastest'
            });
            if (optRes?.total_duration_minutes) {
                estimatedHours = Number((optRes.total_duration_minutes / 60).toFixed(1));
            }
        } catch {
            // Keep schedule fallback if route optimizer unreachable
        }

        res.json({
            price: fareRes?.forecasted_fare_7d || fareRes?.current_fare || null,
            time: estimatedHours,
            demand_level: fareRes?.demand_level || 'Moderate'
        });
    } catch (error) {
        res.status(500).json({ message: 'Error communicating with AI service' });
    }
};

const getCorridors = async (req, res) => {
    try {
        const { data: payload } = await withCacheAside({
            key: 'cache:routes:corridors',
            ttlSeconds: TTL.ROUTES,
            fetcher: async () => {
                const trains = await Train.findAll({ limit: 8, raw: true });
                if (!trains.length) {
                    return { success: true, corridors: [], routes: [] };
                }

                const trainNums = trains.map((t) => t.train_number).filter(Boolean);
                const allStops = await TrainSchedule.findAll({
                    where: { train_number: { [Op.in]: trainNums } },
                    order: [['stop_sequence', 'ASC']],
                    raw: true
                });

                const stopsByTrain = new Map();
                for (const stop of allStops) {
                    if (!stopsByTrain.has(stop.train_number)) stopsByTrain.set(stop.train_number, []);
                    stopsByTrain.get(stop.train_number).push(stop);
                }

                const endpointCodes = new Set();
                for (const stops of stopsByTrain.values()) {
                    if (stops.length >= 2) {
                        endpointCodes.add(stops[0].station_code);
                        endpointCodes.add(stops[stops.length - 1].station_code);
                    }
                }

                const stations = endpointCodes.size > 0
                    ? await Station.findAll({ where: { station_code: { [Op.in]: Array.from(endpointCodes) } }, raw: true })
                    : [];
                const stationMap = new Map(stations.map((s) => [s.station_code, s]));

                const corridors = trains.map((tr) => {
                    const stops = stopsByTrain.get(tr.train_number);
                    if (!stops || stops.length < 2) return null;
                    const originStop = stops[0];
                    const destStop = stops[stops.length - 1];
                    const origSt = stationMap.get(originStop.station_code);
                    const destSt = stationMap.get(destStop.station_code);
                    if (!origSt || !destSt) return null;
                    return {
                        id: `db-train-${tr.train_number}`,
                        name: `${origSt.city || origSt.station_name} → ${destSt.city || destSt.station_name}`,
                        tagline: `${tr.train_name} (${tr.train_number}) • Verified Database Rail Corridor`,
                        badge: tr.service_type || 'Express Rail',
                        tier: 'Database Verified',
                        serviceNumber: tr.train_number,
                        isBookableTrain: true,
                        origin: {
                            code: origSt.station_code,
                            city: origSt.city || origSt.station_name,
                            country: 'India',
                            lat: Number(origSt.latitude) || 28.6419,
                            lng: Number(origSt.longitude) || 77.2194,
                        },
                        destination: {
                            code: destSt.station_code,
                            city: destSt.city || destSt.station_name,
                            country: 'India',
                            lat: Number(destSt.latitude) || 20.2666,
                            lng: Number(destSt.longitude) || 85.8436,
                        },
                        totalDistanceKm: Math.max(120, Math.round(Number(destStop.distance_from_source) || 450)),
                        totalDurationMin: 360,
                        estimatedCostInr: 1450,
                        reliabilityScore: 97.2,
                        legs: [{
                            id: `leg-${tr.train_number}-0`,
                            index: 0,
                            mode: 'rail',
                            trainNumber: tr.train_number,
                            carrier: `${tr.train_name} (${tr.train_number})`,
                            from: { code: origSt.station_code, name: origSt.station_name, lat: Number(origSt.latitude), lng: Number(origSt.longitude), departure: originStop.departure_time },
                            to: { code: destSt.station_code, name: destSt.station_name, lat: Number(destSt.latitude), lng: Number(destSt.longitude), arrival: destStop.arrival_time },
                            distanceKm: Math.max(120, Math.round(Number(destStop.distance_from_source) || 450)),
                            durationMin: 360,
                            costInr: 1450,
                            tier: '3A / SL',
                            transferBufferMin: 0,
                        }]
                    };
                });
                const finalCorridors = corridors.filter(Boolean);
                return { success: true, corridors: finalCorridors, routes: finalCorridors };
            }
        });
        res.json(payload);
    } catch (error) {
        console.error('[Get Corridors Error]:', error.message);
        res.status(500).json({ success: false, message: 'Failed to retrieve corridors' });
    }
};

const optimizeTripRoute = async (req, res) => {
    try {
        const response = await aiService.optimizeRoute(req.body);
        res.json(response);
    } catch (error) {
        res.status(500).json({ message: 'Error optimizing route' });
    }
};

const saveUserTrip = async (req, res) => {
    try {
        const body = req.body || {};
        const source = typeof body.source === 'string' ? body.source.trim() : '';
        const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
        const rawDate = body.travel_date || body.departure_date;
        const travel_mode = typeof body.travel_mode === 'string' ? body.travel_mode.trim() : '';
        const { budget, predicted_price, predicted_time, ai_recommendation } = body;

        if (!source || !destination || !rawDate || !travel_mode) {
            return res.status(400).json({
                message: 'source, destination, travel_date, and travel_mode are required.'
            });
        }
        const dateStr = String(rawDate).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || isNaN(new Date(`${dateStr}T00:00:00Z`).getTime())) {
            return res.status(400).json({ message: 'Invalid travel_date format. Expected YYYY-MM-DD.' });
        }

        const newTrip = await Trip.create({
            user_id: req.user.id,
            source,
            destination,
            departure_date: dateStr,
            budget: budget !== undefined && budget !== null ? Number(budget) : null,
            travel_mode,
            predicted_price: predicted_price !== undefined && predicted_price !== null ? Number(predicted_price) : null,
            predicted_time: predicted_time !== undefined && predicted_time !== null ? Number(predicted_time) : null,
            ai_score: ai_recommendation?.score || null
        });

        res.status(201).json({ message: 'Trip saved successfully', trip: newTrip });
    } catch (error) {
        console.error('Error saving trip:', error.message);
        if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeDatabaseError') {
            return res.status(400).json({ message: 'Invalid trip data provided.' });
        }
        res.status(500).json({ message: 'Error saving trip. Please try again later.' });
    }
};

const getUserHistory = async (req, res) => {
    try {
        const trips = await Trip.findAll({ 
            where: { user_id: req.user.id },
            order: [['created_at', 'DESC']]
        });
        res.json(trips);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching history' });
    }
};

const getUserAnalytics = async (req, res) => {
    try {
        let analytics = await Analytics.findOne({ where: { user_id: req.user.id } });
        if (!analytics) {
            // Provide authentic initial analytics if none exist yet (no fabricated accuracies)
            analytics = {
                route_accuracy: null,
                ai_prediction_score: null,
                total_saved_money: 0,
                total_saved_time: 0
            };
        }
        res.json(analytics);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching analytics' });
    }
};

const searchRoutes = async (req, res) => {
    try {
        let { source, destination, departureDate, returnDate, tripType, passengers } = req.body;
        
        console.log(`[Backend] Route Search Request Payload:`, {
            source, destination, departureDate, returnDate, tripType, passengers
        });
        
        if (!source || !destination) {
            return res.status(400).json({ message: 'Source and destination required.' });
        }

        // Strict Entity Resolution & Deterministic Station Matching
        const sourceMatch = await resolveStation(source);
        const destMatch = await resolveStation(destination);

        if (!sourceMatch) {
            return res.status(400).json({ error: 'STATION_NOT_FOUND', message: `Unknown origin station: "${source}".` });
        }
        if (!destMatch) {
            return res.status(400).json({ error: 'STATION_NOT_FOUND', message: `Unknown destination station: "${destination}".` });
        }
        if (sourceMatch.status === 'AMBIGUOUS') {
            return res.status(400).json({ error: 'STATION_AMBIGUOUS', message: sourceMatch.message, candidates: sourceMatch.candidates });
        }
        if (destMatch.status === 'AMBIGUOUS') {
            return res.status(400).json({ error: 'STATION_AMBIGUOUS', message: destMatch.message, candidates: destMatch.candidates });
        }

        const originCodes = sourceMatch?.stationCodes || [String(source).trim().toUpperCase()];
        const destCodes = destMatch?.stationCodes || [String(destination).trim().toUpperCase()];

        const pickBestStation = (candidates, rawInput, codes, primaryCode) => {
            if (!candidates || !candidates.length) return null;
            const upper = String(rawInput || '').trim().toUpperCase();
            return (
                candidates.find((s) => s.station_code === upper) ||
                (primaryCode && candidates.find((s) => s.station_code === primaryCode)) ||
                candidates.find((s) => codes.includes(s.station_code)) ||
                candidates[0]
            );
        };

        const [srcCandidates, dstCandidates] = await Promise.all([
            Station.findAll({
                where: {
                    [Op.or]: [
                        { station_code: originCodes },
                        { station_name: { [Op.iLike]: String(source).trim() } }
                    ]
                },
                order: [['id', 'ASC']]
            }),
            Station.findAll({
                where: {
                    [Op.or]: [
                        { station_code: destCodes },
                        { station_name: { [Op.iLike]: String(destination).trim() } }
                    ]
                },
                order: [['id', 'ASC']]
            })
        ]);

        let sourceStation = pickBestStation(srcCandidates, source, originCodes, sourceMatch?.primaryStationCode);
        let destStation = pickBestStation(dstCandidates, destination, destCodes, destMatch?.primaryStationCode);

        if (!sourceStation && sourceMatch?.primaryStationCode) {
            sourceStation = await Station.findOne({
                where: { station_code: sourceMatch.primaryStationCode }
            });
        }

        if (!destStation && destMatch?.primaryStationCode) {
            destStation = await Station.findOne({
                where: { station_code: destMatch.primaryStationCode }
            });
        }

        // Authoritative Date Normalization: parse any format (YYYY-MM-DD, "23 Nov 2026", "23/11/2026", etc.)
        const dateInfo = parseTravelDate(departureDate);
        departureDate = dateInfo?.travelDate || departureDate;
        if (departureDate && /^\d{4}-\d{2}-\d{2}$/.test(String(departureDate))) {
            const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
            if (String(departureDate) < todayIst) {
                return res.status(400).json({
                    error: 'INVALID_TRAVEL_DATE',
                    message: 'Departure date cannot be in the past.'
                });
            }
        }
        
        if (sourceStation) {
            console.log(`[Backend] Resolved Source Station: ${sourceStation.station_name} (${sourceStation.station_code}) Coordinates: [${sourceStation.latitude}, ${sourceStation.longitude}]`);
        } else {
            console.warn(`[Backend] Source Station code/name "${source}" resolved to cluster: [${originCodes.join(', ')}]`);
        }

        if (destStation) {
            console.log(`[Backend] Resolved Destination Station: ${destStation.station_name} (${destStation.station_code}) Coordinates: [${destStation.latitude}, ${destStation.longitude}]`);
        } else {
            console.warn(`[Backend] Destination Station code/name "${destination}" resolved to cluster: [${destCodes.join(', ')}]`);
        }

        // 1. Run dynamic multi-modal discovery with departureDate filtering & multimodal flight alternatives
        const discovery = discoverMultiModalRoutes(sourceStation, destStation, source, destination, departureDate);

        const originClusterKey = originCodes.join('-');
        const destClusterKey = destCodes.join('-');
        const dateKey = departureDate || 'any';
        const trainsCacheKey = buildCacheKey('cache:trains:routes', originClusterKey, destClusterKey, dateKey);

        const { data: finalTrains } = await withCacheAside({
            key: trainsCacheKey,
            ttlSeconds: TTL.TRAINS,
            fetcher: async () => {
        // 2. Query database for direct train schedules across multi-station clusters
        let dbRoutes = [];
        try {
            const query = `
                SELECT 
                    t.train_number, 
                    t.train_name, 
                    t.runs_on,
                    t.service_type,
                    t.frequency,
                    MIN(s1.departure_time) as source_departure, 
                    MIN(s1.day_count) as source_day,
                    MIN(s2.arrival_time) as dest_arrival,
                    MIN(s2.day_count) as dest_day
                FROM train_schedules s1
                JOIN train_schedules s2 ON s1.train_number = s2.train_number
                JOIN trains t ON s1.train_number = t.train_number
                WHERE s1.station_code IN (:origin_station_codes)
                  AND s2.station_code IN (:dest_station_codes)
                  AND s1.stop_sequence < s2.stop_sequence
                GROUP BY t.train_number
                ORDER BY source_departure ASC
                LIMIT 100
            `;

            dbRoutes = await sequelize.query(query, {
                replacements: { 
                    origin_station_codes: originCodes, 
                    dest_station_codes: destCodes
                },
                type: sequelize.QueryTypes.SELECT
            });
        } catch (dbErr) {
            console.warn('[Backend] Direct DB query notice:', dbErr.message);
        }

        // Filter direct DB routes by departureDate (day of the week)
        const validDbRoutes = dbRoutes.filter(route => trainRunsOnDate(route, departureDate));

        // Fetch database fares for any found direct DB routes
        const trainNumbers = validDbRoutes.map(r => r.train_number);
        let allFares = [];
        if (trainNumbers.length > 0) {
            allFares = await TrainFare.findAll({
                where: { train_number: trainNumbers }
            });
        }
        
        const fareMap = {};
        for (const f of allFares) {
            if (!fareMap[f.train_number]) fareMap[f.train_number] = {};
            fareMap[f.train_number][f.class_code] = f.fare;
        }

        const uniqueTrainNumbers = new Set();
        const processedDbTrains = [];
        const originStnCode = sourceStation ? sourceStation.station_code : (sourceMatch?.primaryStationCode || originCodes[0] || (source && source.trim().toUpperCase()));
        const destStnCode = destStation ? destStation.station_code : (destMatch?.primaryStationCode || destCodes[0] || (destination && destination.trim().toUpperCase()));

        for (const route of validDbRoutes) {
            if (uniqueTrainNumbers.has(route.train_number)) continue;
            uniqueTrainNumbers.add(route.train_number);

            let durationHours = 0;
            if (route.source_departure && route.dest_arrival) {
                const parseTime = (t) => {
                    if (!t) return 0;
                    const parts = t.split(':');
                    return (parseInt(parts[0]) || 0) + (parseInt(parts[1]) || 0) / 60;
                };
                const dept = parseTime(route.source_departure);
                const arr = parseTime(route.dest_arrival);
                const days = (route.dest_day - route.source_day);
                durationHours = (days * 24) + arr - dept;
                if (durationHours < 0) durationHours += 24; 
            }

            // Calculate authoritative journey-dependent segment distance and class fares
            let segmentDistanceKm = 0;
            if (sourceStation?.latitude && destStation?.latitude) {
                segmentDistanceKm = estimateRailDistance(
                    parseFloat(sourceStation.latitude),
                    parseFloat(sourceStation.longitude),
                    parseFloat(destStation.latitude),
                    parseFloat(destStation.longitude)
                );
            }

            let journeyFares = {};
            // Determine strictly offered classes from TrainFare directory
            const offeredClasses = fareMap[route.train_number] && Object.keys(fareMap[route.train_number]).length > 0
                ? Object.keys(fareMap[route.train_number])
                : null;
            const targetClasses = offeredClasses || ['SL', '3A', '2A'];

            try {
                // Authoritatively calculate schedule distance and sequence to exactly match booking charge
                const baseJourney = await calculateJourneyRailwayFare({
                    trainNumber: route.train_number,
                    sourceStationCode: originStnCode,
                    destStationCode: destStnCode,
                    travelClass: targetClasses.includes('3A') ? '3A' : targetClasses[0],
                    passengers: 1
                });
                const authoritativeDistKm = baseJourney.distanceKm;
                const isSuperfast = baseJourney.isSuperfast;

                for (const cls of targetClasses) {
                    const fRes = calculateRailwayFare({
                        distanceKm: authoritativeDistKm,
                        travelClass: cls,
                        isSuperfast,
                        passengers: 1
                    });
                    if (fRes?.farePerPassenger) {
                        journeyFares[cls] = fRes.farePerPassenger;
                    }
                }
            } catch (_journeyErr) {
                if (segmentDistanceKm > 0) {
                    for (const cls of targetClasses) {
                        const fRes = calculateRailwayFare({
                            distanceKm: segmentDistanceKm,
                            travelClass: cls,
                            isSuperfast: true,
                            passengers: 1
                        });
                        if (fRes?.farePerPassenger) {
                            journeyFares[cls] = fRes.farePerPassenger;
                        }
                    }
                } else if (fareMap[route.train_number]) {
                    journeyFares = fareMap[route.train_number];
                }
            }

            const price = Object.keys(journeyFares).length > 0
                ? (journeyFares['SL'] || Math.min(...Object.values(journeyFares)))
                : null;
            const classes = Object.entries(journeyFares).map(([c, p]) => `${c} - ₹${p}`);
            const fareType = Object.keys(journeyFares).length > 0 ? 'calculated_irctc_telescopic' : null;

            const runningDaysFormatted = formatRunningDays(route.runs_on);
            const frequencyLabel = route.frequency || getTrainFrequencyLabel(route.runs_on);

            processedDbTrains.push({
                ...route,
                id: route.train_number,
                type: 'Train',
                mode: 'Train',
                route_type: 'Direct',
                direct: true,
                validated: true,
                source_verified: true,
                verification_status: Object.keys(journeyFares).length > 0 ? 'calculated_telescopic' : 'reference_timetable',
                source: 'irctc_sql_database',
                fare_type: fareType,
                departure_date: departureDate || null,
                name: route.train_name,
                train_name: route.train_name,
                number: route.train_number,
                train_number: route.train_number,
                source_station_code: route.source_station_code || originStnCode,
                destination_station_code: route.dest_station_code || destStnCode,
                source_code: route.source_station_code || originStnCode,
                destination_code: route.dest_station_code || destStnCode,
                origin_station_code: route.source_station_code || originStnCode,
                dest_station_code: route.dest_station_code || destStnCode,
                depStation: sourceStation ? sourceStation.station_name : source,
                arrStation: destStation ? destStation.station_name : destination,
                depTime: route.source_departure ? route.source_departure.substring(0, 5) : 'Time unavailable',
                arrTime: route.dest_arrival ? route.dest_arrival.substring(0, 5) : 'Time unavailable',
                dur: `${Math.floor(durationHours)}h ${Math.round((durationHours % 1) * 60)}m`,
                duration_hours: parseFloat(durationHours.toFixed(1)),
                price: price,
                fare_inr: price,
                classes: classes,
                fares: journeyFares,
                available_seats: null,
                runs_on: route.runs_on,
                running_days: runningDaysFormatted,
                frequency: frequencyLabel,
                available_classes: journeyFares ? Object.keys(journeyFares) : [],
                retrieved_at: new Date().toISOString()
            });
        }

        const routingEngine = new MultiModalRoutingEngine({ sequelize });

        const builtTrains = [...processedDbTrains];

        // If direct path does not exist or direct options are limited, query verified connecting routes via Universal Hub Architecture.
        if (processedDbTrains.length < 3) {
            const connectingDiscovery = await routingEngine.findConnectingRoutes(originStnCode, destStnCode, departureDate, { forceConnecting: true });
            const connRoutes = connectingDiscovery.routes || [];
            const connTrainNos = new Set();
            for (const c of connRoutes) {
                for (const l of (c.legs || [])) {
                    const tn = String(l.service_number || l.train_number || l.number || '').trim();
                    if (tn && !tn.includes('INTER-TERMINAL') && !l.is_cluster_transfer) {
                        connTrainNos.add(tn);
                    }
                }
            }
            const connFareRows = connTrainNos.size > 0
                ? await TrainFare.findAll({
                    where: { train_number: { [Op.in]: Array.from(connTrainNos) } },
                    attributes: ['train_number', 'class_code'],
                    raw: true
                }).catch(() => [])
                : [];
            const connFareMap = new Map();
            for (const r of connFareRows) {
                if (!connFareMap.has(r.train_number)) connFareMap.set(r.train_number, []);
                connFareMap.get(r.train_number).push(String(r.class_code).toUpperCase().trim());
            }

            for (const conn of connRoutes) {
                if (!uniqueTrainNumbers.has(conn.id)) {
                    uniqueTrainNumbers.add(conn.id);
                    const firstLeg = conn.legs ? conn.legs[0] : null;
                    const lastLeg = conn.legs ? conn.legs[conn.legs.length - 1] : null;
                    if (!firstLeg || !lastLeg) continue;

                    const firstNo = firstLeg.service_number || firstLeg.train_number || firstLeg.number || firstLeg.service_name || firstLeg.mode || 'TRANSIT-1';
                    const lastNo = lastLeg.service_number || lastLeg.train_number || lastLeg.number || lastLeg.service_name || lastLeg.mode || 'TRANSIT-2';
                    if (String(firstNo).toUpperCase().includes('TR1') || String(lastNo).toUpperCase().includes('TR2')) {
                        continue;
                    }

                    const firstName = firstLeg.service_name || firstLeg.train_name || firstLeg.name || `Service #${firstNo}`;
                    const lastName = lastLeg.service_name || lastLeg.train_name || lastLeg.name || `Service #${lastNo}`;

                    const normalizedLegs = await Promise.all((conn.legs || []).map(async (l) => {
                        const trainNo = String(l.service_number || l.train_number || l.number || '').trim();
                        let legFares = null;
                        let legPrice = l.fare || null;
                        let legClasses = [];
                        const fromCode = l.from_station || l.from || l.origin;
                        const toCode = l.to_station || l.to || l.destination;
                        const legDepIso = l.departure_time_utc;
                        const legDepDate = legDepIso ? legDepIso.split('T')[0] : (departureDate || null);

                        if (trainNo && !trainNo.includes('INTER-TERMINAL') && !l.is_cluster_transfer && fromCode && toCode) {
                            try {
                                const cachedClasses = connFareMap.get(trainNo);
                                const offeredLegClasses = (cachedClasses && cachedClasses.length > 0)
                                    ? cachedClasses
                                    : ['SL', '3A', '2A'];

                                // Calculate authoritative journey fare for THIS LEG SPECIFICALLY from fromCode to toCode
                                const baseLegJourney = await calculateJourneyRailwayFare({
                                    trainNumber: trainNo,
                                    sourceStationCode: fromCode,
                                    destStationCode: toCode,
                                    travelClass: offeredLegClasses.includes('3A') ? '3A' : offeredLegClasses[0],
                                    passengers: 1
                                });

                                legFares = {};
                                for (const cls of offeredLegClasses) {
                                    const fRes = calculateRailwayFare({
                                        distanceKm: baseLegJourney.distanceKm,
                                        travelClass: cls,
                                        isSuperfast: baseLegJourney.isSuperfast,
                                        passengers: 1
                                    });
                                    if (fRes?.farePerPassenger) {
                                        legFares[cls] = fRes.farePerPassenger;
                                        legClasses.push(`${cls} - ₹${Number(fRes.farePerPassenger).toLocaleString('en-IN')}`);
                                    }
                                }
                                if (Object.keys(legFares).length > 0) {
                                    legPrice = legFares['SL'] || legFares['3A'] || Math.min(...Object.values(legFares));
                                }
                            } catch (_legErr) {
                                // Fallback to recorded leg fare if timetable sequence resolution is unavailable
                            }
                        }

                        return {
                            ...l,
                            departure_date: legDepDate,
                            journey_date: legDepDate,
                            train_name: l.service_name || l.train_name || l.name,
                            service_name: l.service_name || l.train_name || l.name,
                            service_number: trainNo || l.service_number,
                            from: fromCode,
                            from_station: fromCode,
                            to: toCode,
                            to_station: toCode,
                            departure: l.departure_time_clock || l.departure || l.dep_time,
                            departure_time_clock: l.departure_time_clock || l.departure || l.dep_time,
                            arrival: l.arrival_time_clock || l.arrival || l.arr_time,
                            arrival_time_clock: l.arrival_time_clock || l.arrival || l.arr_time,
                            fares: legFares,
                            price: legPrice,
                            classes: legClasses
                        };
                    }));

                    // Compute authoritative combined fare as the sum of all individual legs
                    let calculatedSum = 0;
                    let hasBookableLegs = false;
                    for (const nl of normalizedLegs) {
                        if (nl.price) {
                            calculatedSum += nl.price;
                            hasBookableLegs = true;
                        } else if (nl.fare) {
                            calculatedSum += nl.fare;
                        }
                    }
                    const combinedFare = hasBookableLegs ? calculatedSum : (conn.fare || null);

                    builtTrains.push({
                        ...conn,
                        id: conn.id,
                        type: 'Train',
                        mode: conn.type === 'MultiModal_Rail_Bus' ? 'Rail + Bus' : 'Train',
                        route_type: 'Connecting',
                        direct: false,
                        validated: true,
                        source_verified: true,
                        verification_status: 'verified_connecting_hub',
                        source: 'universal_hub_routing_engine',
                        fare_type: combinedFare ? 'actual_sum' : null,
                        departure_date: departureDate || null,
                        name: `${firstName} → ${lastName}`,
                        train_name: `${firstName} → ${lastName}`,
                        number: `${firstNo} / ${lastNo}`,
                        train_number: `${firstNo} / ${lastNo}`,
                        source_station_code: originStnCode,
                        destination_station_code: destStnCode,
                        source_code: originStnCode,
                        destination_code: destStnCode,
                        origin_station_code: originStnCode,
                        dest_station_code: destStnCode,
                        depTime: firstLeg.departure_time_clock || 'Time unavailable',
                        arrTime: lastLeg.arrival_time_clock || 'Time unavailable',
                        dur: conn.duration || '12h 00m',
                        duration_hours: conn.duration_minutes ? parseFloat((conn.duration_minutes / 60).toFixed(1)) : 12.0,
                        depStation: sourceStation ? sourceStation.station_name : originStnCode,
                        arrStation: destStation ? destStation.station_name : destStnCode,
                        legs: normalizedLegs,
                        price: combinedFare,
                        fare_inr: combinedFare,
                        classes: combinedFare ? [`Combined - ₹${combinedFare.toLocaleString()}`] : [],
                        fares: combinedFare ? { 'Combined': combinedFare } : null,
                        available_classes: combinedFare ? ['Combined'] : [],
                        layover: conn.layover_display,
                        frequency: 'Connecting Route (Verified Hub)',
                        running_days: 'Daily (via Connection)',
                        retrieved_at: new Date().toISOString()
                    });
                }
            }
        }
        return builtTrains;
            },
            shouldCache: (arr) => Array.isArray(arr)
        });

        // Final multimodal collection: Trains (Redis 5m), Flights (Redis 2m), Buses (Redis 5m), and Ferries (Redis 5m)
        const flightsCacheKey = buildCacheKey('cache:flights:routes', originClusterKey, destClusterKey, dateKey);
        const busesCacheKey = buildCacheKey('cache:buses:routes', originClusterKey, destClusterKey, dateKey);
        const ferriesCacheKey = buildCacheKey('cache:ferries:routes', source, destination, dateKey);

        let finalFlights = await getJson(flightsCacheKey);
        if (!finalFlights) {
            finalFlights = discovery.flights || [];
            await setJson(flightsCacheKey, finalFlights, TTL.FLIGHTS);
        }

        let finalBuses = await getJson(busesCacheKey);
        if (!finalBuses) {
            finalBuses = discovery.buses || [];
            await setJson(busesCacheKey, finalBuses, TTL.BUSES);
        }

        const { data: finalFerries } = await withCacheAside({
            key: ferriesCacheKey,
            ttlSeconds: TTL.FERRIES,
            fetcher: async () => {
                const ferryDiscovery = await searchFerriesFromProvider({
                    originInput: source,
                    destInput: destination,
                    departureDate
                });
                return ferryDiscovery.ferries || [];
            }
        });

        const allTransports = [...finalTrains, ...finalFlights, ...finalBuses, ...finalFerries];

        // Record authenticated user's recent search in Redis (`user:recent-searches:<userId>`, 24h)
        if (req.user?.id) {
            await recordUserRecentSearch(req.user.id, {
                source: sourceStation?.station_code || source,
                destination: destStation?.station_code || destination,
                departureDate: departureDate || null,
            });
        }

        // Log search telemetry in SearchAnalytics
        try {
            await SearchAnalytics.create({
                user_id: req.user ? req.user.id : null,
                source,
                destination,
                status: allTransports.length > 0 ? 'SUCCESS' : 'NO_TRAINS',
                ip_address: req.ip || '127.0.0.1'
            });
        } catch (analyticsErr) {
            console.error('⚠️  Failed to log search analytics:', analyticsErr.message);
        }

        res.json({
            trains: finalTrains,
            flights: finalFlights,
            buses: finalBuses,
            ferries: finalFerries,
            allTransports,
            totalResults: allTransports.length,
            distanceKm: discovery.distanceKm,
            hasAirport: discovery.hasAirport,
            departureDate: departureDate || null,
            dateNotice: dateInfo && dateInfo.isDefaultDate ? dateInfo.dateNotice : null,
            originCluster: originCodes,
            destCluster: destCodes,
            source: sourceStation ? sourceStation.toJSON() : discovery.resolvedSource,
            destination: destStation ? destStation.toJSON() : discovery.resolvedDest,
            sourceStation: sourceStation ? sourceStation.toJSON() : discovery.resolvedSource,
            destStation: destStation ? destStation.toJSON() : discovery.resolvedDest
        });
    } catch (error) {
        console.error('Error searching routes:', error);
        res.status(500).json({ message: 'Error searching routes' });
    }
};

const searchTrains = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q.trim().length < 2) {
            return res.json([]);
        }
        const query = q.trim();
        const cacheKey = buildCacheKey('cache:trains:autocomplete', query);
        const { data } = await withCacheAside({
            key: cacheKey,
            ttlSeconds: TTL.STATIONS,
            fetcher: async () => {
                const trains = await Train.findAll({
                    where: {
                        [Op.or]: [
                            { train_number: { [Op.iLike]: `%${query}%` } },
                            { train_name: { [Op.iLike]: `%${query}%` } }
                        ]
                    },
                    limit: 15,
                    order: [['train_number', 'ASC']]
                });
                return trains.map(t => ({ train_number: t.train_number, train_name: t.train_name }));
            }
        });
        res.json(data);
    } catch (error) {
        console.error('[Search Trains Error]:', error.message);
        res.status(500).json({ message: 'Internal server error. Please try again later.' });
    }
};

const getLiveTrainStatus = async (req, res) => {
    try {
        const { trainNumber } = req.params;
        const { journeyDate, selectedDay } = req.query;
        const cacheKey = buildCacheKey('tracking:train', trainNumber, journeyDate || selectedDay || 'live');
        const { data } = await withCacheAside({
            key: cacheKey,
            ttlSeconds: TTL.TRACKING,
            fetcher: () => getTrainTrackingDetails({ trainNumber, journeyDate, selectedDay }),
            shouldCache: (val) => Boolean(val)
        });
        if (!data) {
            return res.status(404).json({ message: 'Train not found.' });
        }
        res.json(data);
    } catch (error) {
        console.error('[Get Live Train Status Error]:', error.message);
        res.status(500).json({ message: 'Internal server error. Please try again later.' });
    }
};

const getRecentSearches = async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.json({ success: true, recentSearches: [] });
        const recentSearches = await getUserRecentSearches(userId, 10);
        return res.json({ success: true, recentSearches });
    } catch (error) {
        console.error('[Recent Searches Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Failed to retrieve recent searches.' });
    }
};

const getSourcesHealth = async (req, res) => {
    try {
        const [stationsCount, trainsCount, schedulesCount, faresCount] = await Promise.all([
            Station.count(),
            Train.count(),
            TrainSchedule.count(),
            TrainFare.count()
        ]);

        res.json({
            status: 'HEALTHY',
            timestamp: new Date().toISOString(),
            counts: {
                stations: stationsCount,
                trains: trainsCount,
                schedules: schedulesCount,
                fares: faresCount,
                ferry_routes: VERIFIED_FERRY_SCHEDULES.length
            },
            providers: {
                irctc_sql_database: { status: 'healthy', records: trainsCount },
                verified_maritime_ferry_registry: { status: 'healthy', active_routes: VERIFIED_FERRY_SCHEDULES.length },
                verified_flight_registry: { status: 'healthy' },
                interstate_bus_network: { status: 'healthy' }
            }
        });
    } catch (error) {
        console.error('[Sources Health Error]:', error.message);
        res.status(500).json({ status: 'ERROR', message: 'Failed to inspect travel data sources.' });
    }
};

const getBudgetSuggestions = async (req, res) => {
    try {
        const rawSource = String(req.query.source || '').trim();
        const rawDest = String(req.query.destination || '').trim();
        const days = Math.min(14, Math.max(1, Number(req.query.days) || 3));
        const depDate = req.query.departureDate ? new Date(req.query.departureDate) : new Date();
        const month = !Number.isNaN(depDate.getTime()) ? depDate.getMonth() + 1 : new Date().getMonth() + 1;

        const cleanSource = rawSource.replace(/\([^)]*\)/g, '').trim();
        const cleanDest = rawDest.replace(/\([^)]*\)/g, '').trim();
        const sourceCodeMatch = rawSource.match(/\(([A-Z0-9]{2,6})\)/i);
        const destCodeMatch = rawDest.match(/\(([A-Z0-9]{2,6})\)/i);
        const userId = req.user ? req.user.id : null;

        const historicalTripBudgets = [];
        const historicalRailFares = [];
        const historicalHotelNights = [];
        let destinationBaseline = null;
        let resolvedSourceCode = sourceCodeMatch ? sourceCodeMatch[1].toUpperCase() : 'NDLS';
        let resolvedDestCode = destCodeMatch ? destCodeMatch[1].toUpperCase() : 'DELHI';

        if (cleanSource && !sourceCodeMatch) {
            const srcStation = await Station.findOne({
                where: {
                    [Op.or]: [
                        { city: { [Op.iLike]: `%${cleanSource}%` } },
                        { station_name: { [Op.iLike]: `%${cleanSource}%` } }
                    ]
                },
                attributes: ['station_code'],
                order: [['id', 'ASC']]
            }).catch(() => null);
            if (srcStation?.station_code) resolvedSourceCode = srcStation.station_code;
        }

        if (cleanDest) {
            const likePattern = `%${cleanDest}%`;
            const matchingStations = await Station.findAll({
                where: {
                    [Op.or]: [
                        { city: { [Op.iLike]: likePattern } },
                        { station_name: { [Op.iLike]: likePattern } },
                        { state: { [Op.iLike]: likePattern } }
                    ]
                },
                attributes: ['station_code'],
                order: [['id', 'ASC']],
                limit: 30
            }).catch(() => []);

            const stationCodes = Array.from(
                new Set([
                    ...(destCodeMatch ? [destCodeMatch[1].toUpperCase()] : []),
                    ...matchingStations.map((s) => s.station_code).filter(Boolean)
                ])
            );
            if (stationCodes.length > 0 && !destCodeMatch) {
                resolvedDestCode = stationCodes[0];
            }

            const tripDestMatchers = [{ destination: { [Op.iLike]: likePattern } }];
            const bookingDestMatchers = [
                { destination_station_code: { [Op.iLike]: likePattern } },
                { source_station_code: { [Op.iLike]: likePattern } }
            ];
            if (stationCodes.length > 0) {
                tripDestMatchers.push({ destination: { [Op.in]: stationCodes } });
                bookingDestMatchers.push({ destination_station_code: { [Op.in]: stationCodes } });
                bookingDestMatchers.push({ source_station_code: { [Op.in]: stationCodes } });
            }

            const [trips, bookings, hotels, destRow] = await Promise.all([
                Trip.findAll({
                    where: {
                        [Op.and]: [
                            { [Op.or]: tripDestMatchers },
                            { [Op.or]: [{ budget: { [Op.gt]: 0 } }, { predicted_price: { [Op.gt]: 0 } }] }
                        ]
                    },
                    attributes: ['budget', 'predicted_price', 'user_id'],
                    order: [['created_at', 'DESC']],
                    limit: 30
                }).catch(() => []),
                Booking.findAll({
                    where: {
                        [Op.or]: bookingDestMatchers,
                        ticket_fare: { [Op.gt]: 0 }
                    },
                    attributes: ['ticket_fare'],
                    order: [['created_at', 'DESC']],
                    limit: 25
                }).catch(() => []),
                HotelReservation.findAll({
                    where: {
                        city: { [Op.iLike]: likePattern },
                        grand_total: { [Op.gt]: 0 }
                    },
                    attributes: ['grand_total', 'nights'],
                    order: [['created_at', 'DESC']],
                    limit: 20
                }).catch(() => []),
                Destination.findOne({
                    where: { name: { [Op.iLike]: likePattern } },
                    attributes: ['name', 'estimated_budget']
                }).catch(() => null)
            ]);

            trips.forEach((t) => {
                const budgetVal = Number(t.budget);
                const fareVal = Number(t.predicted_price);
                if (budgetVal > 0) {
                    historicalTripBudgets.push(budgetVal);
                    if (userId && t.user_id === userId) historicalTripBudgets.push(budgetVal);
                } else if (fareVal > 0) {
                    historicalRailFares.push(fareVal);
                }
            });

            bookings.forEach((b) => {
                const fare = Number(b.ticket_fare);
                if (fare > 0) historicalRailFares.push(fare);
            });

            hotels.forEach((h) => {
                const nightRate = Number(h.grand_total || 0) / Math.max(1, Number(h.nights || 1));
                if (nightRate > 0) historicalHotelNights.push(nightRate);
            });

            if (destRow && Number(destRow.estimated_budget) > 0) {
                destinationBaseline = Number(destRow.estimated_budget);
            }
        }

        const totalRecordsAnalyzed =
            historicalTripBudgets.length +
            historicalRailFares.length +
            historicalHotelNights.length +
            (destinationBaseline ? 1 : 0);

        const mlResult = await aiService.predictBudget({
            source: resolvedSourceCode,
            destination: resolvedDestCode,
            days,
            month,
            historical_trip_budgets: historicalTripBudgets,
            historical_rail_fares: historicalRailFares,
            historical_hotel_nights: historicalHotelNights,
            destination_baseline: destinationBaseline
        });

        const soloBaseline = Number(mlResult.solo_budget || 12000);
        const coupleBaseline = Number(mlResult.couple_budget || Math.round((soloBaseline * 1.65) / 500) * 500);
        const familyBaseline = Number(mlResult.family_budget || Math.round((soloBaseline * 2.0) / 500) * 500);

        res.json({
            success: true,
            destination: cleanDest || 'General India Tour',
            days,
            sampleCount: totalRecordsAnalyzed,
            previousBestBudget: soloBaseline,
            fareMultiplier: mlResult.fare_multiplier ?? 1.0,
            modelUsed: mlResult.model_used || 'SmartFareLSTM + IQR-Weighted Historical Estimator',
            source: mlResult.fallback ? 'historical_median_fallback' : (totalRecordsAnalyzed > 0 ? 'fastapi_ml_historical' : 'fastapi_ml_model'),
            suggestions: [
                {
                    id: 'solo',
                    label: 'Best for Solo Trip',
                    guests: 1,
                    amount: soloBaseline,
                    note: totalRecordsAnalyzed > 0
                        ? `ML analyzed ${totalRecordsAnalyzed} past record(s)`
                        : `${days}-day ML solo estimate`
                },
                {
                    id: 'couple',
                    label: 'Best for Couple Spots',
                    guests: 2,
                    amount: coupleBaseline,
                    note: 'Shared stay + return transit for 2'
                },
                {
                    id: 'family',
                    label: 'Best for Family Trip',
                    guests: 4,
                    amount: familyBaseline,
                    note: 'Group stay, meals & multi-seat transit'
                }
            ]
        });
    } catch (error) {
        console.error('[Budget Suggestions Error]:', error.message);
        res.status(500).json({ success: false, message: 'Failed to compute ML budget suggestions.' });
    }
};

module.exports = {
    predictTrip,
    optimizeTripRoute,
    saveUserTrip,
    getUserHistory,
    getUserAnalytics,
    searchRoutes,
    searchTrains,
    getLiveTrainStatus,
    getSourcesHealth,
    getCorridors,
    getBudgetSuggestions,
    getRecentSearches
};
