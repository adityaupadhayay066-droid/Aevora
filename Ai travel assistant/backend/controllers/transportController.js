'use strict';

const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  City,
  TransportOperator,
  TransportRoute,
  TransportService,
  TransportStop,
  TransportFare,
  TransportBooking,
  Wallet,
  WalletTransaction,
} = require('../models');
const {
  fetchFromPostgres,
  fetchFromExternalProviders,
  formatServiceRecord,
} = require('../services/transportSearchService');
const {
  TTL,
  buildCacheKey,
  withCacheAside,
  delPattern,
} = require('../services/redisCacheService');

const VALID_TRANSPORT_TYPES = new Set(['all', 'bus', 'train', 'flight', 'cab']);
const VALID_SORTS = new Set(['price_low', 'price_high', 'duration', 'departure_time']);

exports.searchTransport = async (req, res) => {
  try {
    const {
      origin,
      destination,
      departure_date,
      transport_type = 'all',
      passengers = 1,
      min_price,
      max_price,
      sort_by = 'price_low',
      page = 1,
      limit = 20,
    } = req.query;

    if (!origin || !String(origin).trim() || !destination || !String(destination).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Both origin and destination query parameters are required.',
      });
    }

    const typeNorm = String(transport_type || 'all').trim().toLowerCase();
    if (!VALID_TRANSPORT_TYPES.has(typeNorm)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transport_type. Allowed values: all, bus, train, flight, cab.',
      });
    }

    const paxNum = Number(passengers);
    if (!Number.isInteger(paxNum) || paxNum < 1 || paxNum > 12) {
      return res.status(400).json({
        success: false,
        message: 'Passengers must be an integer between 1 and 12.',
      });
    }

    if (departure_date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(departure_date))) {
        return res.status(400).json({
          success: false,
          message: 'departure_date must be in YYYY-MM-DD format.',
        });
      }
      const today = new Date().toISOString().slice(0, 10);
      if (String(departure_date) < today) {
        return res.status(400).json({
          success: false,
          message: 'departure_date cannot be in the past.',
        });
      }
    }

    const sortNorm = VALID_SORTS.has(String(sort_by)) ? String(sort_by) : 'price_low';
    const cacheKey = buildCacheKey('cache:transport:search', {
      origin: String(origin).trim().toLowerCase(),
      destination: String(destination).trim().toLowerCase(),
      departure_date: departure_date || 'any',
      transport_type: typeNorm,
      passengers: paxNum,
      min_price: min_price || '',
      max_price: max_price || '',
      sort_by: sortNorm,
      page: Number(page) || 1,
      limit: Number(limit) || 20,
    });

    const { data, fromCache } = await withCacheAside({
      key: cacheKey,
      ttlSeconds: TTL.ROUTES / 6, // 300s (5 min)
      fetcher: async () => {
        const dbData = await fetchFromPostgres({
          origin,
          destination,
          departureDate: departure_date || null,
          transportType: typeNorm,
          passengers: paxNum,
          minPrice: min_price,
          maxPrice: max_price,
          sortBy: sortNorm,
          page: Number(page) || 1,
          limit: Number(limit) || 20,
        });
        const externalResults = await fetchFromExternalProviders({
          origin,
          destination,
          departureDate: departure_date,
          transportType: typeNorm,
        });
        return {
          ...dbData,
          externalCount: externalResults.length,
        };
      },
    });

    return res.json({
      success: true,
      fromCache,
      origin: String(origin).trim(),
      destination: String(destination).trim(),
      departure_date: departure_date || null,
      passengers: paxNum,
      ...data,
    });
  } catch (err) {
    console.error('Transport search error:', err);
    return res.status(500).json({ success: false, message: 'Failed to search transport services.' });
  }
};

exports.getCities = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const cacheKey = buildCacheKey('cache:transport:cities', q || 'all');

    const { data: cities, fromCache } = await withCacheAside({
      key: cacheKey,
      ttlSeconds: TTL.STATIONS, // 1 hour
      fetcher: async () => {
        const where = q
          ? {
              [Op.or]: [
                { city_name: { [Op.iLike]: `%${q}%` } },
                { state: { [Op.iLike]: `%${q}%` } },
                { airport_code: { [Op.iLike]: `%${q}%` } },
                { railway_station_code: { [Op.iLike]: `%${q}%` } },
              ],
            }
          : {};
        const rows = await City.findAll({
          where,
          order: [['city_name', 'ASC']],
          limit: 30,
        });
        return rows.map((c) => c.get({ plain: true }));
      },
    });

    return res.json({ success: true, fromCache, cities });
  } catch (err) {
    console.error('Get transport cities error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load cities.' });
  }
};

exports.getRoutes = async (_req, res) => {
  try {
    const { data: routes, fromCache } = await withCacheAside({
      key: 'cache:transport:routes:all',
      ttlSeconds: TTL.ROUTES, // 30 minutes
      fetcher: async () => {
        const rows = await TransportRoute.findAll({
          where: { is_active: true },
          include: [
            { model: City, as: 'OriginCity' },
            { model: City, as: 'DestinationCity' },
          ],
          order: [['id', 'ASC']],
        });
        return rows.map((r) => r.get({ plain: true }));
      },
    });

    return res.json({ success: true, fromCache, routes });
  } catch (err) {
    console.error('Get transport routes error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load transport routes.' });
  }
};

exports.getServiceById = async (req, res) => {
  try {
    const serviceId = Number(req.params.service_id);
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid service_id.' });
    }

    const row = await TransportService.findByPk(serviceId, {
      include: [
        { model: TransportOperator, as: 'Operator' },
        {
          model: TransportRoute,
          as: 'Route',
          include: [
            { model: City, as: 'OriginCity' },
            { model: City, as: 'DestinationCity' },
          ],
        },
        { model: TransportStop, as: 'Stops' },
        { model: TransportFare, as: 'Fares' },
      ],
    });

    if (!row) {
      return res.status(404).json({ success: false, message: 'Transport service not found.' });
    }

    return res.json({
      success: true,
      service: formatServiceRecord(row),
    });
  } catch (err) {
    console.error('Get transport service detail error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load transport service details.' });
  }
};

exports.getOperators = async (_req, res) => {
  try {
    const rows = await TransportOperator.findAll({
      where: { is_active: true },
      order: [['operator_name', 'ASC']],
    });
    return res.json({
      success: true,
      operators: rows.map((o) => o.get({ plain: true })),
    });
  } catch (err) {
    console.error('Get transport operators error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load transport operators.' });
  }
};

exports.getFilters = async (_req, res) => {
  try {
    const [priceBounds] = await sequelize.query(`
      SELECT
        COALESCE(MIN(base_fare), 0) AS min_price,
        COALESCE(MAX(base_fare), 15000) AS max_price
      FROM transport_services
      WHERE is_active = TRUE;
    `);
    const operators = await TransportOperator.findAll({
      where: { is_active: true },
      attributes: ['id', 'operator_name', 'transport_type'],
      order: [['operator_name', 'ASC']],
    });
    return res.json({
      success: true,
      filters: {
        transport_types: ['bus', 'train', 'flight', 'cab'],
        min_price: Number(priceBounds?.[0]?.min_price ?? 0),
        max_price: Number(priceBounds?.[0]?.max_price ?? 15000),
        operators: operators.map((o) => o.get({ plain: true })),
        sort_options: [
          { id: 'price_low', label: 'Price: Low to High' },
          { id: 'price_high', label: 'Price: High to Low' },
          { id: 'duration', label: 'Shortest Duration' },
          { id: 'departure_time', label: 'Earliest Departure' },
        ],
      },
    });
  } catch (err) {
    console.error('Get transport filters error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load transport filters.' });
  }
};

exports.createTransportBooking = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const { service_id, travel_date, seat_class, passenger_details } = req.body;
    const svcId = Number(service_id);
    if (!Number.isInteger(svcId) || svcId <= 0 || !travel_date || !Array.isArray(passenger_details) || passenger_details.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'service_id, travel_date, and at least one passenger detail are required.',
      });
    }

    const svc = await TransportService.findByPk(svcId, {
      include: [{ model: TransportFare, as: 'Fares' }],
    });
    if (!svc || !svc.is_active) {
      return res.status(404).json({ success: false, message: 'Selected transport service is not available.' });
    }

    if (svc.verification_status === 'enquiry_only') {
      return res.status(400).json({
        success: false,
        message: 'This service is enquiry-only. Please contact the operator directly.',
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    if (String(travel_date) < today) {
      return res.status(400).json({ success: false, message: 'travel_date cannot be in the past.' });
    }

    const paxCount = passenger_details.length;
    if (svc.available_seats !== null && Number(svc.available_seats) < paxCount) {
      return res.status(400).json({ success: false, message: 'Insufficient seats available.' });
    }

    const matchedFare = (svc.Fares || []).find((f) => f.seat_class === seat_class) || svc.Fares?.[0];
    const unitPrice = matchedFare ? Number(matchedFare.total_price) : Number(svc.base_fare);
    const totalAmount = Number((unitPrice * paxCount).toFixed(2));
    const bookingRef = `AVE-TR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

    const booking = await TransportBooking.create({
      user_id: req.user.id,
      service_id: svc.id,
      booking_reference: bookingRef,
      travel_date,
      seat_class: matchedFare?.seat_class || seat_class || 'Standard',
      passenger_count: paxCount,
      passenger_details,
      total_amount: totalAmount,
      booking_status: 'Pending',
      payment_status: 'Unpaid',
    });

    await delPattern('cache:transport:search:*');

    return res.status(201).json({
      success: true,
      booking: booking.get({ plain: true }),
      service_summary: {
        service_name: svc.service_name,
        transport_type: svc.transport_type,
        departure_location: svc.departure_location,
        arrival_location: svc.arrival_location,
        departure_time: svc.departure_time,
        arrival_time: svc.arrival_time,
        verification_status: svc.verification_status,
      },
    });
  } catch (err) {
    console.error('Create transport booking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create transport booking.' });
  }
};

exports.payTransportBookingWithWallet = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    if (!req.user?.id) {
      await t.rollback();
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const bookingId = Number(req.params.id);
    const booking = await TransportBooking.findOne({
      where: { id: bookingId, user_id: req.user.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!booking) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Transport booking not found.' });
    }
    if (booking.payment_status === 'Paid') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Booking is already paid.' });
    }

    const amount = Number(booking.total_amount);
    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!wallet || Number(wallet.balance) < amount) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'Insufficient Aveora Wallet balance to complete this booking.',
      });
    }

    const newBalance = Number((Number(wallet.balance) - amount).toFixed(2));
    await wallet.update({ balance: newBalance }, { transaction: t });

    await WalletTransaction.create(
      {
        wallet_id: wallet.id,
        user_id: req.user.id,
        type: 'debit',
        amount,
        description: `Transport Booking ${booking.booking_reference}`,
        reference_id: booking.booking_reference,
        status: 'completed',
      },
      { transaction: t }
    );

    await booking.update(
      {
        payment_status: 'Paid',
        booking_status: 'Confirmed',
      },
      { transaction: t }
    );

    await t.commit();
    return res.json({
      success: true,
      message: 'Transport booking confirmed & paid via Aveora Wallet.',
      booking: booking.get({ plain: true }),
      wallet: { balance: newBalance },
    });
  } catch (err) {
    await t.rollback();
    console.error('Pay transport booking with wallet error:', err);
    return res.status(500).json({ success: false, message: 'Wallet payment failed.' });
  }
};

exports.confirmTransportPayment = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const bookingId = Number(req.params.id);
    const { payment_reference } = req.body;
    if (!payment_reference || String(payment_reference).trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Valid verified payment_reference is required.',
      });
    }

    const booking = await TransportBooking.findOne({
      where: { id: bookingId, user_id: req.user.id },
    });
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Transport booking not found.' });
    }

    await booking.update({
      payment_status: 'Paid',
      booking_status: 'Confirmed',
    });

    return res.json({
      success: true,
      message: 'Payment verified and transport booking confirmed.',
      booking: booking.get({ plain: true }),
    });
  } catch (err) {
    console.error('Confirm transport payment error:', err);
    return res.status(500).json({ success: false, message: 'Failed to confirm payment.' });
  }
};

exports.cancelTransportBooking = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const bookingId = Number(req.params.id);
    const booking = await TransportBooking.findOne({
      where: { id: bookingId, user_id: req.user.id },
    });
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Transport booking not found.' });
    }
    if (booking.booking_status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled.' });
    }
    await booking.update({
      booking_status: 'Cancelled',
      payment_status: booking.payment_status === 'Paid' ? 'Refund Pending' : 'Unpaid',
    });
    return res.json({
      success: true,
      booking: booking.get({ plain: true }),
    });
  } catch (err) {
    console.error('Cancel transport booking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel transport booking.' });
  }
};

exports.getUserTransportBookings = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const rows = await TransportBooking.findAll({
      where: { user_id: req.user.id },
      include: [
        {
          model: TransportService,
          as: 'Service',
          include: [{ model: TransportOperator, as: 'Operator' }],
        },
      ],
      order: [['created_at', 'DESC']],
    });
    return res.json({
      success: true,
      bookings: rows.map((b) => b.get({ plain: true })),
    });
  } catch (err) {
    console.error('Get user transport bookings error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch transport bookings.' });
  }
};
