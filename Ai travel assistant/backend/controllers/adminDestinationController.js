const { Destination, FoodRecommendation, Station, DestinationActivity, DestinationSeason, DestinationImage } = require('../models');
const { Op } = require('sequelize');
const hotelService = require('../services/hotelService');
const { DestinationDataService } = require('../services/travelDatasetService');
const { TTL, buildCacheKey, withCacheAside, delPattern } = require('../services/redisCacheService');

const toSlug = (name = '') =>
    String(name)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const SLUG_ALIASES = {
    andaman: 'andaman-islands',
    'new-delhi': 'delhi',
};

const serializePublicDestination = (dest) => {
    const plain = typeof dest.toJSON === 'function' ? dest.toJSON() : { ...dest };
    return {
        ...plain,
        name: plain.name || '',
        state: plain.state || 'India',
        country: plain.country || 'India',
        description: plain.description || '',
        image_url: plain.image_url || 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200',
        best_time_to_visit: plain.best_time_to_visit || 'October to March',
        estimated_budget: plain.estimated_budget !== null && plain.estimated_budget !== undefined ? Number(plain.estimated_budget) : null,
        slug: toSlug(plain.name),
        attractions: Array.isArray(plain.attractions) ? plain.attractions : [],
        food_recommendations: Array.isArray(plain.food_recommendations) ? plain.food_recommendations : [],
        tags: Array.isArray(plain.tags) ? plain.tags : [],
    };
};

// GET /api/admin/destinations
const getDestinations = async (req, res) => {
    try {
        const { search = '', status = '', page = 1, limit = 10, sortBy = 'popularity', order = 'DESC' } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (search) {
            whereClause[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },
                { state: { [Op.iLike]: `%${search}%` } },
                { country: { [Op.iLike]: `%${search}%` } }
            ];
        }
        if (status && status !== 'all') {
            whereClause.status = status;
        }

        const allowedSortFields = ['id', 'name', 'state', 'country', 'popularity', 'status', 'created_at'];
        const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
        const safeOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const { count, rows } = await Destination.findAndCountAll({
            where: whereClause,
            order: [[safeSortBy, safeOrder]],
            limit: parseInt(limit),
            offset
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)),
            destinations: rows
        });
    } catch (error) {
        console.error('getDestinations error:', error);
        return res.status(500).json({ success: false, message: 'Failed to retrieve destinations.' });
    }
};

// GET /api/admin/destinations/:id
const getDestinationById = async (req, res) => {
    try {
        const { id } = req.params;
        const destination = await Destination.findByPk(id);
        if (!destination) {
            return res.status(404).json({ success: false, message: 'Destination not found.' });
        }
        return res.json({ success: true, destination });
    } catch (error) {
        console.error('[AdminDestinationController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// POST /api/admin/destinations
const createDestination = async (req, res) => {
    try {
        const {
            name, state, country = 'India', description, image_url, popularity = 80,
            best_time_to_visit, estimated_budget, attractions, food_recommendations,
            safety_info, local_transport, tags, status = 'active'
        } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: 'Destination name is required.' });
        }

        const destination = await Destination.create({
            name,
            state,
            country,
            description,
            image_url: image_url || 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200',
            popularity: parseInt(popularity) || 80,
            best_time_to_visit,
            estimated_budget: estimated_budget ? parseFloat(estimated_budget) : null,
            attractions: Array.isArray(attractions) ? attractions : (attractions ? attractions.split(',').map(s => s.trim()) : []),
            food_recommendations: Array.isArray(food_recommendations) ? food_recommendations : (food_recommendations ? food_recommendations.split(',').map(s => s.trim()) : []),
            safety_info,
            local_transport,
            tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map(s => s.trim()) : ['Popular']),
            status
        });

        await delPattern('cache:destinations:*');
        return res.status(201).json({ success: true, destination, message: 'Destination created successfully.' });
    } catch (error) {
        console.error('createDestination error:', error);
        console.error('[AdminDestinationController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// PUT /api/admin/destinations/:id
const updateDestination = async (req, res) => {
    try {
        const { id } = req.params;
        const destination = await Destination.findByPk(id);
        if (!destination) {
            return res.status(404).json({ success: false, message: 'Destination not found.' });
        }

        const ALLOWED_FIELDS = [
            'name', 'state', 'country', 'description', 'image_url', 'popularity',
            'best_time_to_visit', 'estimated_budget', 'attractions',
            'food_recommendations', 'safety_info', 'local_transport', 'tags', 'status'
        ];
        const updates = {};
        for (const key of ALLOWED_FIELDS) {
            if (req.body[key] !== undefined) {
                updates[key] = req.body[key];
            }
        }
        if (updates.attractions && !Array.isArray(updates.attractions)) {
            updates.attractions = String(updates.attractions).split(',').map(s => s.trim()).filter(Boolean);
        }
        if (updates.food_recommendations && !Array.isArray(updates.food_recommendations)) {
            updates.food_recommendations = String(updates.food_recommendations).split(',').map(s => s.trim()).filter(Boolean);
        }
        if (updates.tags && !Array.isArray(updates.tags)) {
            updates.tags = String(updates.tags).split(',').map(s => s.trim()).filter(Boolean);
        }

        await destination.update(updates);
        await delPattern('cache:destinations:*');
        return res.json({ success: true, destination, message: 'Destination updated successfully.' });
    } catch (error) {
        console.error('[AdminDestinationController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// DELETE /api/admin/destinations/:id
const deleteDestination = async (req, res) => {
    try {
        const { id } = req.params;
        const destination = await Destination.findByPk(id);
        if (!destination) {
            return res.status(404).json({ success: false, message: 'Destination not found.' });
        }
        await destination.destroy();
        await delPattern('cache:destinations:*');
        return res.json({ success: true, message: 'Destination deleted successfully.' });
    } catch (error) {
        console.error('[AdminDestinationController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const getPublicDestinations = async (req, res) => {
    try {
        const { search = '', category = '', limit = 50 } = req.query || {};
        const parsedLimit = Math.min(100, parseInt(limit, 10) || 50);
        const cacheKey = buildCacheKey('cache:destinations:list', search || 'all', category || 'all', parsedLimit);

        const { data: payload } = await withCacheAside({
            key: cacheKey,
            ttlSeconds: TTL.DESTINATIONS,
            fetcher: async () => {
                const where = { status: 'active' };
                if (search && search.trim()) {
                    const q = `%${search.trim()}%`;
                    where[Op.or] = [
                        { name: { [Op.iLike]: q } },
                        { state: { [Op.iLike]: q } },
                        { country: { [Op.iLike]: q } },
                        { description: { [Op.iLike]: q } },
                        { local_transport: { [Op.iLike]: q } }
                    ];
                }
                const rows = await Destination.findAll({
                    where,
                    order: [['popularity', 'DESC']],
                    limit: parsedLimit
                });

                let destinations = rows.map(serializePublicDestination);
                if (category && category.trim() && !['all', 'all escapes'].includes(category.trim().toLowerCase())) {
                    const cat = category.trim().toLowerCase();
                    destinations = destinations.filter((d) =>
                        d.tags.some((t) => String(t).toLowerCase().includes(cat))
                    );
                }

                return { success: true, total: destinations.length, destinations };
            }
        });

        console.log(
            `[PostgreSQL Destinations Query] search="${String(search || '').trim()}" category="${String(category || '').trim()}" -> returned ${payload.total} record(s)`
        );
        return res.json(payload);
    } catch (error) {
        console.error('[PublicDestinations Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Failed to retrieve public destinations.' });
    }
};

// GET /api/destinations/:id
const getPublicDestinationById = async (req, res) => {
    try {
        const rawParam = String(req.params.id || '').trim();
        if (!rawParam) {
            return res.status(400).json({ success: false, message: 'Destination identifier is required.' });
        }

        const detailCacheKey = buildCacheKey('cache:destinations:detail', rawParam);
        const { data: detailPayload } = await withCacheAside({
            key: detailCacheKey,
            ttlSeconds: TTL.DESTINATIONS,
            fetcher: async () => {
                let destination = null;
                if (/^\d+$/.test(rawParam)) {
                    destination = await Destination.findOne({
                        where: { id: parseInt(rawParam, 10), status: 'active' }
                    });
                } else {
                    const normalizedParam = SLUG_ALIASES[toSlug(rawParam)] || toSlug(rawParam);
                    const activeRows = await Destination.findAll({ where: { status: 'active' } });
                    destination = activeRows.find((d) => {
                        const slug = toSlug(d.name);
                        return slug === normalizedParam || slug.includes(normalizedParam) || normalizedParam.includes(slug);
                    }) || null;
                }

                const csvDetail = await DestinationDataService.getByNameOrId(rawParam);

                if (!destination && !csvDetail) return null;

                if (!destination && csvDetail) {
                    const hotelStats = hotelService.isDataLoaded()
                        ? hotelService.searchHotels(csvDetail.name, { limit: 1 })
                        : { matchedCity: null, hotels: [] };
                    return {
                        success: true,
                        destination: {
                            id: csvDetail.record_id,
                            name: csvDetail.name,
                            state: csvDetail.state,
                            country: csvDetail.country,
                            description: csvDetail.grounded_summary || `${csvDetail.name} (${csvDetail.state}, ${csvDetail.country}) — ${csvDetail.data_status}.`,
                            image_url: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200',
                            best_time_to_visit: csvDetail.best_months || 'Not Available',
                            estimated_budget: csvDetail.price_min_inr,
                            slug: toSlug(csvDetail.name),
                            coordinates: csvDetail.coordinates,
                            nearest_gateways: csvDetail.nearest_gateways,
                            csv_price_display: csvDetail.price_display,
                            csv_verification_status: csvDetail.verification_status,
                            csv_data_status: csvDetail.data_status,
                            csv_activities: csvDetail.activities,
                            csv_hotels: csvDetail.hotels,
                            csv_routes: csvDetail.routes,
                            csv_stopovers: csvDetail.stopovers,
                            activities: csvDetail.activities.map((a) => ({
                                id: a.record_id,
                                name: a.name,
                                category: a.category_or_type,
                                price_display: a.price_display,
                                duration_or_hours: a.duration_or_hours,
                                verification_status: a.verification_status,
                                notes: a.notes,
                            })),
                            seasons: [],
                            images: [],
                            gatewayStation: null,
                            dbFoodRecommendations: [],
                            hotelSummary: {
                                matchedCity: hotelStats.matchedCity || csvDetail.city_name,
                                hasVerifiedStays: Boolean((hotelStats.hotels && hotelStats.hotels.length > 0) || csvDetail.hotels.length > 0),
                            },
                        },
                    };
                }

                const serialized = serializePublicDestination(destination);
                const csvEnrich = csvDetail || (await DestinationDataService.getByNameOrId(serialized.name));
                const searchTerms = [serialized.name, serialized.state].filter(Boolean);

                let dbFood = [];
                try {
                    dbFood = await FoodRecommendation.findAll({
                        where: {
                            [Op.or]: searchTerms.map((term) => ({ city: { [Op.iLike]: `%${term}%` } }))
                        },
                        limit: 10
                    });
                } catch {
                    dbFood = [];
                }

                let gatewayStation = null;
                try {
                    const stateHint = serialized.state ? String(serialized.state).split('&')[0].trim() : '';
                    const stationWhere = {
                        [Op.or]: [
                            { city: { [Op.iLike]: `%${serialized.name}%` } },
                            { station_name: { [Op.iLike]: `%${serialized.name}%` } }
                        ]
                    };
                    if (stateHint) {
                        stationWhere.state = { [Op.iLike]: `%${stateHint}%` };
                    }
                    gatewayStation = await Station.findOne({
                        where: stationWhere,
                        attributes: ['station_code', 'station_name', 'city', 'state', 'latitude', 'longitude']
                    });
                } catch {
                    gatewayStation = null;
                }

                const hotelStats = hotelService.isDataLoaded()
                    ? hotelService.searchHotels(serialized.name, { limit: 1 })
                    : { matchedCity: null, hotels: [] };

                const [dbActivities, dbSeasons, dbImages] = await Promise.all([
                    DestinationActivity.findAll({ where: { destination_id: destination.id } }).catch(() => []),
                    DestinationSeason.findAll({ where: { destination_id: destination.id } }).catch(() => []),
                    DestinationImage.findAll({ where: { destination_id: destination.id } }).catch(() => []),
                ]);

                return {
                    success: true,
                    destination: {
                        ...serialized,
                        coordinates: csvEnrich?.coordinates || null,
                        nearest_gateways: csvEnrich?.nearest_gateways || null,
                        csv_price_display: csvEnrich?.price_display || null,
                        csv_verification_status: csvEnrich?.verification_status || null,
                        csv_data_status: csvEnrich?.data_status || null,
                        csv_activities: csvEnrich?.activities || [],
                        csv_hotels: csvEnrich?.hotels || [],
                        csv_routes: csvEnrich?.routes || [],
                        csv_stopovers: csvEnrich?.stopovers || [],
                        activities: dbActivities.map((a) => a.get({ plain: true })),
                        seasons: dbSeasons.map((s) => s.get({ plain: true })),
                        images: dbImages.map((i) => i.get({ plain: true })),
                        gatewayStation: gatewayStation ? gatewayStation.toJSON() : null,
                        dbFoodRecommendations: dbFood.map((f) => (typeof f.toJSON === 'function' ? f.toJSON() : f)),
                        hotelSummary: {
                            matchedCity: hotelStats.matchedCity || null,
                            hasVerifiedStays: Boolean(hotelStats.matchedCity && hotelStats.hotels.length > 0),
                        },
                    }
                };
            },
            shouldCache: (v) => v !== null
        });

        if (!detailPayload) {
            console.log(`[PostgreSQL Destination Detail] lookup="${rawParam}" -> 0 matching records (404)`);
            return res.status(404).json({ success: false, message: 'Destination not found.' });
        }

        return res.json(detailPayload);
    } catch (error) {
        console.error('[PublicDestinationById Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Failed to retrieve destination details.' });
    }
};

module.exports = {
    getDestinations,
    getPublicDestinations,
    getPublicDestinationById,
    getDestinationById,
    createDestination,
    updateDestination,
    deleteDestination
};
