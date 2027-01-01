'use strict';

const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  City,
  User,
  TransportOperator,
  TransportRoute,
  TransportService,
  TransportStop,
  TransportFare,
  TransportBooking,
  Transaction,
  Wallet,
  WalletTransaction,
} = require('../models');
const { sendBookingCancellationEmail } = require('../services/emailService');
const {
  fetchFromPostgres,
  fetchFromExternalProviders,
  searchUnifiedTransport,
  formatServiceRecord,
} = require('../services/transportSearchService');
const { CityDataService } = require('../services/travelDatasetService');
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
        return searchUnifiedTransport({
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
        const pgCities = rows.map((c) => c.get({ plain: true }));
        const csvCities = await CityDataService.list({ q });
        const seen = new Set(pgCities.map((c) => String(c.city_name || '').toLowerCase()));
        for (const cc of csvCities) {
          if (!seen.has(cc.normalized_name)) {
            seen.add(cc.normalized_name);
            pgCities.push({
              id: cc.city_id,
              city_name: cc.name,
              state: cc.state,
              country: cc.country,
              airport_code: cc.airport_code,
              railway_station_code: cc.railway_station_code,
              latitude: cc.latitude,
              longitude: cc.longitude,
              source: 'csv_dataset',
            });
          }
        }
        return pgCities.sort((a, b) => String(a.city_name).localeCompare(String(b.city_name)));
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
  const t = await sequelize.transaction();
  try {
    if (!req.user?.id) {
      await t.rollback();
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const { service_id, travel_date, seat_class, passenger_details } = req.body;
    const svcId = Number(service_id);
    if (!Number.isInteger(svcId) || svcId <= 0 || !travel_date || !Array.isArray(passenger_details) || passenger_details.length === 0) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'service_id, travel_date, and at least one passenger detail are required.',
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    if (String(travel_date) < today) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'travel_date cannot be in the past.' });
    }

    const svc = await TransportService.findByPk(svcId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!svc || !svc.is_active) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Selected transport service is not available.' });
    }

    if (svc.verification_status === 'enquiry_only') {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'This service is enquiry-only. Please contact the operator directly.',
      });
    }

    const svcFares = await TransportFare.findAll({
      where: { service_id: svc.id },
      transaction: t,
    });
    const paxCount = passenger_details.length;
    const matchedFare = svcFares.find((f) => f.seat_class === seat_class) || svcFares[0];
    const resolvedSeatClass = matchedFare?.seat_class || seat_class || 'Standard';

    // Idempotency guard: prevent duplicate Pending bookings for identical requests within 5 minutes
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const existingPending = await TransportBooking.findOne({
      where: {
        user_id: req.user.id,
        service_id: svc.id,
        travel_date,
        seat_class: resolvedSeatClass,
        passenger_count: paxCount,
        booking_status: 'Pending',
        payment_status: 'Unpaid',
        created_at: { [Op.gte]: fiveMinAgo },
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (existingPending) {
      await t.commit();
      return res.status(200).json({
        success: true,
        idempotent_replay: true,
        booking: existingPending.get({ plain: true }),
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
    }

    if (svc.available_seats !== null && Number(svc.available_seats) < paxCount) {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Insufficient seats available.' });
    }

    // Atomically decrement available_seats when tracked
    if (svc.available_seats !== null) {
      await svc.update(
        { available_seats: Number(svc.available_seats) - paxCount },
        { transaction: t }
      );
    }

    const unitPrice = matchedFare ? Number(matchedFare.total_price) : Number(svc.base_fare);
    const totalAmount = Number((unitPrice * paxCount).toFixed(2));
    const bookingRef = `AVE-TR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

    const booking = await TransportBooking.create(
      {
        user_id: req.user.id,
        service_id: svc.id,
        booking_reference: bookingRef,
        travel_date,
        seat_class: resolvedSeatClass,
        passenger_count: paxCount,
        passenger_details,
        total_amount: totalAmount,
        booking_status: 'Pending',
        payment_status: 'Unpaid',
      },
      { transaction: t }
    );

    await t.commit();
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
    await t.rollback();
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
    if (booking.booking_status === 'Cancelled') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Cannot pay for a cancelled booking.' });
    }
    if (booking.payment_status === 'Paid') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Booking is already paid.' });
    }
    if (booking.payment_status === 'Refunded' || booking.payment_status === 'Refund Pending') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Cannot pay for a refunded booking.' });
    }

    const amount = Number(booking.total_amount);
    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!wallet || wallet.status === 'FROZEN') {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: wallet?.status === 'FROZEN' ? 'Your Aveora Wallet is currently frozen.' : 'Aveora Wallet not found.',
      });
    }

    if (Number(wallet.balance) < amount) {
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
        type: 'DEBIT',
        amount,
        balance_after: newBalance,
        reference: `TR-PAY-${booking.booking_reference}`,
        description: `Transport Booking ${booking.booking_reference}`,
        method: 'AVEORA_WALLET',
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
  const t = await sequelize.transaction();
  try {
    if (!req.user?.id) {
      await t.rollback();
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const bookingId = Number(req.params.id);
    const { payment_reference, gateway_order_id, gateway_payment_id, gateway_signature } = req.body;

    const booking = await TransportBooking.findOne({
      where: { id: bookingId, user_id: req.user.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!booking) {
      await t.rollback();
      return res.status(404).json({ success: false, message: 'Transport booking not found.' });
    }
    if (booking.booking_status === 'Cancelled') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Cannot confirm payment for a cancelled booking.' });
    }
    if (booking.payment_status === 'Paid') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Booking is already paid.' });
    }
    if (booking.payment_status === 'Refunded' || booking.payment_status === 'Refund Pending') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Cannot confirm payment for a refunded booking.' });
    }

    // Strict server-side payment verification (never accept arbitrary 6-char strings)
    let verified = false;

    // Path 1: Cryptographic Razorpay HMAC-SHA256 signature verification
    if (gateway_order_id && gateway_payment_id && gateway_signature && process.env.RAZORPAY_KEY_SECRET) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${gateway_order_id}|${gateway_payment_id}`)
        .digest('hex');
      const sigBuf = Buffer.from(String(gateway_signature), 'utf8');
      const expBuf = Buffer.from(expected, 'utf8');
      if (sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)) {
        verified = true;
      }
    }

    // Path 2: Verified server-side Transaction record matching user & amount
    const refCandidate = String(gateway_payment_id || payment_reference || '').trim();
    if (!verified && refCandidate) {
      const txn = await Transaction.findOne({
        where: {
          user_id: req.user.id,
          status: 'Success',
          [Op.or]: [{ payment_id: refCandidate }, { transaction_id: refCandidate }],
        },
        transaction: t,
      });
      if (txn && Number(txn.amount) >= Number(booking.total_amount)) {
        verified = true;
      }
    }

    if (!verified) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: 'Payment verification requires a valid gateway HMAC signature or a verified server-side transaction.',
      });
    }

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
      message: 'Payment verified and transport booking confirmed.',
      booking: booking.get({ plain: true }),
    });
  } catch (err) {
    await t.rollback();
    console.error('Confirm transport payment error:', err);
    return res.status(500).json({ success: false, message: 'Failed to confirm payment.' });
  }
};

exports.cancelTransportBooking = async (req, res) => {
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
    if (booking.booking_status === 'Cancelled') {
      await t.rollback();
      return res.status(400).json({ success: false, message: 'Booking is already cancelled.' });
    }

    // Atomically restore seats if tracked
    const svc = await TransportService.findByPk(booking.service_id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (svc && svc.available_seats !== null) {
      await svc.update(
        { available_seats: Number(svc.available_seats) + Number(booking.passenger_count) },
        { transaction: t }
      );
    }

    let nextPaymentStatus = 'Unpaid';
    let refundedAmount = 0;

    if (booking.payment_status === 'Paid') {
      const debitTxn = await WalletTransaction.findOne({
        where: {
          user_id: req.user.id,
          type: 'DEBIT',
          reference: `TR-PAY-${booking.booking_reference}`,
        },
        transaction: t,
      });

      const refundRef = `TR-REFUND-${booking.booking_reference}`;
      const existingRefund = await WalletTransaction.findOne({
        where: { reference: refundRef },
        transaction: t,
      });

      if (debitTxn && !existingRefund) {
        const wallet = await Wallet.findOne({
          where: { user_id: req.user.id },
          transaction: t,
          lock: t.LOCK.UPDATE,
        });
        if (wallet) {
          refundedAmount = Number(booking.total_amount);
          const refundedBalance = Number((Number(wallet.balance) + refundedAmount).toFixed(2));
          await wallet.update({ balance: refundedBalance }, { transaction: t });
          await WalletTransaction.create(
            {
              wallet_id: wallet.id,
              user_id: req.user.id,
              type: 'CREDIT',
              amount: refundedAmount,
              balance_after: refundedBalance,
              reference: refundRef,
              description: `Refund for cancelled Transport Booking ${booking.booking_reference}`,
              method: 'WALLET_REFUND',
            },
            { transaction: t }
          );
          nextPaymentStatus = 'Refunded';
        } else {
          nextPaymentStatus = 'Refund Pending';
        }
      } else if (existingRefund) {
        nextPaymentStatus = 'Refunded';
      } else {
        // Paid via external gateway (refund settled asynchronously by gateway)
        nextPaymentStatus = 'Refund Pending';
      }
    }

    await booking.update(
      {
        booking_status: 'Cancelled',
        payment_status: nextPaymentStatus,
      },
      { transaction: t }
    );

    await t.commit();
    await delPattern('cache:transport:search:*');

    const userRecord = req.user?.email ? req.user : await User.findByPk(req.user.id).catch(() => null);
    if (userRecord && userRecord.email) {
      sendBookingCancellationEmail({
        user: userRecord,
        booking,
        refundAmount: refundedAmount,
        reason: 'User cancelled transport booking'
      }).catch((err) => {
        console.warn('[Cancel Transport Email Warning]:', err.message);
      });
    }

    return res.json({
      success: true,
      booking: booking.get({ plain: true }),
      refunded_amount: refundedAmount,
    });
  } catch (err) {
    await t.rollback();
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
