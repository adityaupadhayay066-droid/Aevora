const { Station, Train, Booking, Trip, FavoriteRoute } = require('../models');
const { Op } = require('sequelize');

/**
 * Serve Nodes and Links for the Interactive Knowledge Graph grounded in the traveler's real DB data.
 */
const getGraphData = async (req, res) => {
    try {
        const userId = req.user?.id;
        const nodeMap = new Map();
        const links = [];

        const addNode = (node) => {
            if (!nodeMap.has(node.id)) {
                nodeMap.set(node.id, node);
            }
        };

        addNode({ id: `user_${userId || 'current'}`, label: req.user?.name || 'Current Traveler', group: 'user', value: 24 });
        const userNodeId = `user_${userId || 'current'}`;

        const [bookings, trips, favorites] = userId
            ? await Promise.all([
                Booking.findAll({ where: { user_id: userId }, order: [['booking_date', 'DESC']], limit: 6 }),
                Trip.findAll({ where: { user_id: userId }, order: [['created_at', 'DESC']], limit: 6 }),
                FavoriteRoute.findAll({ where: { user_id: userId }, order: [['created_at', 'DESC']], limit: 6 })
            ])
            : [[], [], []];

        const stationCodes = new Set();
        const trainNumbers = new Set();

        for (const b of bookings) {
            if (b.source_station_code) stationCodes.add(String(b.source_station_code).toUpperCase());
            if (b.destination_station_code) stationCodes.add(String(b.destination_station_code).toUpperCase());
            if (b.train_number) trainNumbers.add(String(b.train_number));
        }
        for (const f of favorites) {
            if (f.source_code) stationCodes.add(String(f.source_code).toUpperCase());
            if (f.dest_code) stationCodes.add(String(f.dest_code).toUpperCase());
        }

        const [matchedStations, matchedTrains, fallbackStations, fallbackTrains] = await Promise.all([
            stationCodes.size > 0 ? Station.findAll({ where: { station_code: { [Op.in]: [...stationCodes] } } }) : [],
            trainNumbers.size > 0 ? Train.findAll({ where: { train_number: { [Op.in]: [...trainNumbers] } } }) : [],
            stationCodes.size === 0 ? Station.findAll({ limit: 8 }) : [],
            trainNumbers.size === 0 ? Train.findAll({ limit: 5 }) : []
        ]);

        const stationLookup = new Map();
        for (const st of [...matchedStations, ...fallbackStations]) {
            const code = String(st.station_code).toUpperCase();
            stationLookup.set(code, st);
            const stNodeId = `station_${code}`;
            const cityLabel = st.city || st.station_name.split(' ')[0];
            const cityNodeId = `city_${cityLabel.toLowerCase().replace(/\s+/g, '_')}`;
            addNode({ id: stNodeId, label: `${st.station_name} (${code})`, group: 'station', value: 18 });
            addNode({ id: cityNodeId, label: cityLabel, group: 'city', value: 22 });
            links.push({ source: cityNodeId, target: stNodeId, label: 'serves' });
        }

        const trainLookup = new Map();
        for (const tr of [...matchedTrains, ...fallbackTrains]) {
            const num = String(tr.train_number);
            trainLookup.set(num, tr);
            addNode({ id: `train_${num}`, label: `${tr.train_name} (#${num})`, group: 'route', value: 17 });
        }

        for (const b of bookings) {
            const bNodeId = `booking_${b.id}`;
            addNode({
                id: bNodeId,
                label: `${b.booking_reference || `BK-${b.id}`} (${b.booking_status})`,
                group: 'booking',
                value: 16
            });
            links.push({ source: userNodeId, target: bNodeId, label: 'booked' });

            const srcCode = b.source_station_code ? String(b.source_station_code).toUpperCase() : null;
            const dstCode = b.destination_station_code ? String(b.destination_station_code).toUpperCase() : null;
            if (srcCode && nodeMap.has(`station_${srcCode}`)) {
                links.push({ source: bNodeId, target: `station_${srcCode}`, label: 'departs_from' });
            }
            if (dstCode && nodeMap.has(`station_${dstCode}`)) {
                links.push({ source: bNodeId, target: `station_${dstCode}`, label: 'arrives_at' });
            }
            if (b.train_number && nodeMap.has(`train_${b.train_number}`)) {
                links.push({ source: bNodeId, target: `train_${b.train_number}`, label: 'on_service' });
            }
        }

        for (const tr of trips) {
            const tNodeId = `trip_${tr.id}`;
            addNode({
                id: tNodeId,
                label: `${tr.source || 'Origin'} -> ${tr.destination}`,
                group: 'trip',
                value: 15
            });
            links.push({ source: userNodeId, target: tNodeId, label: 'planned' });
            const destKey = `city_${String(tr.destination).split(',')[0].trim().toLowerCase().replace(/\s+/g, '_')}`;
            if (!nodeMap.has(destKey)) {
                addNode({ id: destKey, label: tr.destination, group: 'city', value: 21 });
            }
            links.push({ source: tNodeId, target: destKey, label: 'explores' });
        }

        for (const f of favorites) {
            if (f.source_code && f.dest_code) {
                const sId = `station_${String(f.source_code).toUpperCase()}`;
                const dId = `station_${String(f.dest_code).toUpperCase()}`;
                if (nodeMap.has(sId) && nodeMap.has(dId)) {
                    links.push({ source: sId, target: dId, label: 'saved_corridor' });
                }
            }
        }

        res.json({ nodes: Array.from(nodeMap.values()), links });
    } catch (e) {
        console.error('[Get Knowledge Graph Error]:', e);
        res.status(500).json({ message: e.message });
    }
};

module.exports = { getGraphData };
