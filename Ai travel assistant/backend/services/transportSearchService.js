'use strict';

const { Op } = require('sequelize');
const {
  sequelize,
  City,
  TransportOperator,
  TransportRoute,
  TransportService,
  TransportStop,
  TransportFare,
} = require('../models');

/**
 * Cleanly separates PostgreSQL database results, future external provider hooks,
 * and normalized reference records into a single consistent schema.
 */

const CITY_CODE_ALIASES = {
  ndls: 'Delhi',
  del: 'Delhi',
  dli: 'Delhi',
  'new delhi': 'Delhi',
  kuu: 'Bhuntar',
  ixc: 'Chandigarh',
  cdg: 'Chandigarh',
};

function normalizeCityQuery(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  const stripped = clean.replace(/\s*\([^)]*\)\s*/g, '').trim();
  const alias = CITY_CODE_ALIASES[stripped.toLowerCase()];
  return alias || stripped;
}

function parseDepartureMinutes(timeStr) {
  const match = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 9999;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatServiceRecord(svc) {
  const plain = svc.get ? svc.get({ plain: true }) : svc;
  const fares = Array.isArray(plain.Fares) ? plain.Fares : [];
  const stops = Array.isArray(plain.Stops)
    ? [...plain.Stops].sort((a, b) => a.stop_order - b.stop_order)
    : [];
  const primaryFare = fares[0] || null;
  const basePrice = primaryFare ? Number(primaryFare.base_price) : Number(plain.base_fare || 0);
  const taxes = primaryFare ? Number(primaryFare.taxes) : 0;
  const totalPrice = primaryFare ? Number(primaryFare.total_price) : Number(plain.base_fare || 0);

  const isSample = plain.data_source === 'reference_sample' || plain.verification_status === 'sample_reference';
  const isEnquiryOnly = plain.verification_status === 'enquiry_only';
  const isBookable = !isEnquiryOnly && plain.verification_status === 'live_verified';

  return {
    id: plain.id,
    service_name: plain.service_name,
    transport_type: plain.transport_type,
    operator: plain.Operator
      ? {
          id: plain.Operator.id,
          operator_name: plain.Operator.operator_name,
          transport_type: plain.Operator.transport_type,
          logo_url: plain.Operator.logo_url,
          website: plain.Operator.website,
          contact_details: plain.Operator.contact_details,
        }
      : null,
    route: plain.Route
      ? {
          id: plain.Route.id,
          distance_km: Number(plain.Route.distance_km),
          estimated_duration_minutes: Number(plain.Route.estimated_duration_minutes),
          route_type: plain.Route.route_type,
          origin_city: plain.Route.OriginCity || null,
          destination_city: plain.Route.DestinationCity || null,
        }
      : null,
    departure_location: plain.departure_location,
    arrival_location: plain.arrival_location,
    departure_time: plain.departure_time,
    arrival_time: plain.arrival_time,
    duration_minutes: Number(plain.duration_minutes),
    distance_km: plain.Route ? Number(plain.Route.distance_km) : null,
    base_fare: Number(plain.base_fare),
    taxes,
    total_price: totalPrice,
    currency: primaryFare?.currency || 'INR',
    available_seats: plain.available_seats !== null && plain.available_seats !== undefined
      ? Number(plain.available_seats)
      : null,
    travel_date: plain.travel_date,
    data_source: plain.data_source,
    verification_status: plain.verification_status,
    is_sample: isSample,
    is_bookable: isBookable,
    availability_status: isBookable
      ? 'Live Verified'
      : isEnquiryOnly
      ? 'Enquiry Only (Estimated)'
      : 'Reference Schedule (Sample)',
    cancellation_policy: plain.cancellation_policy,
    legs: Array.isArray(plain.legs_metadata) ? plain.legs_metadata : null,
    stops,
    fares: fares.map((f) => ({
      id: f.id,
      seat_class: f.seat_class,
      base_price: Number(f.base_price),
      taxes: Number(f.taxes),
      total_price: Number(f.total_price),
      currency: f.currency,
    })),
    last_verified_at: plain.last_verified_at,
  };
}

async function resolveCityInPostgres(query) {
  const clean = normalizeCityQuery(query);
  if (!clean) return null;

  return City.findOne({
    where: {
      [Op.or]: [
        sequelize.where(sequelize.fn('LOWER', sequelize.col('city_name')), clean.toLowerCase()),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('airport_code')), clean.toLowerCase()),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('railway_station_code')), clean.toLowerCase()),
      ],
    },
  });
}

async function fetchFromPostgres({
  origin,
  destination,
  departureDate,
  transportType,
  passengers = 1,
  minPrice,
  maxPrice,
  sortBy = 'price_low',
  page = 1,
  limit = 20,
}) {
  const originCity = await resolveCityInPostgres(origin);
  const destCity = await resolveCityInPostgres(destination);

  if (!originCity || !destCity) {
    return {
      originCity: originCity ? originCity.get({ plain: true }) : null,
      destinationCity: destCity ? destCity.get({ plain: true }) : null,
      results: [],
      totalCount: 0,
      page: Number(page) || 1,
      totalPages: 1,
    };
  }

  const routes = await TransportRoute.findAll({
    where: {
      origin_city_id: originCity.id,
      destination_city_id: destCity.id,
      is_active: true,
    },
  });

  if (!routes.length) {
    return {
      originCity: originCity.get({ plain: true }),
      destinationCity: destCity.get({ plain: true }),
      results: [],
      totalCount: 0,
      page: Number(page) || 1,
      totalPages: 1,
    };
  }

  const routeIds = routes.map((r) => r.id);
  const whereClause = {
    route_id: { [Op.in]: routeIds },
    is_active: true,
  };

  if (transportType && String(transportType).toLowerCase() !== 'all') {
    whereClause.transport_type = String(transportType).trim().toLowerCase();
  }

  if (departureDate) {
    whereClause[Op.or] = [{ travel_date: null }, { travel_date: departureDate }];
  }

  if (minPrice !== undefined && minPrice !== null && minPrice !== '') {
    const minP = Number(minPrice);
    if (Number.isFinite(minP)) {
      whereClause.base_fare = { ...(whereClause.base_fare || {}), [Op.gte]: minP };
    }
  }

  if (maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
    const maxP = Number(maxPrice);
    if (Number.isFinite(maxP)) {
      whereClause.base_fare = { ...(whereClause.base_fare || {}), [Op.lte]: maxP };
    }
  }

  const rows = await TransportService.findAll({
    where: whereClause,
    include: [
      { model: TransportOperator, as: 'Operator', where: { is_active: true }, required: true },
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

  let normalized = rows.map(formatServiceRecord);

  // Respect verified passenger capacity when available_seats is explicitly set
  const pax = Math.max(1, Number(passengers) || 1);
  normalized = normalized.filter(
    (s) => s.available_seats === null || s.available_seats >= pax
  );

  // Sorting
  if (sortBy === 'price_high') {
    normalized.sort((a, b) => b.total_price - a.total_price);
  } else if (sortBy === 'duration') {
    normalized.sort((a, b) => a.duration_minutes - b.duration_minutes);
  } else if (sortBy === 'departure_time') {
    normalized.sort((a, b) => parseDepartureMinutes(a.departure_time) - parseDepartureMinutes(b.departure_time));
  } else {
    normalized.sort((a, b) => a.total_price - b.total_price);
  }

  const totalCount = normalized.length;
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit));
  const paged = normalized.slice((safePage - 1) * safeLimit, safePage * safeLimit);

  return {
    originCity: originCity.get({ plain: true }),
    destinationCity: destCity.get({ plain: true }),
    results: paged,
    totalCount,
    page: safePage,
    totalPages,
  };
}

/**
 * Integration point for future authorized external provider APIs
 * (IRCTC-approved partners, HRTC, authorized bus/flight/cab APIs).
 * Returns empty until live provider credentials are configured.
 */
async function fetchFromExternalProviders() {
  return [];
}

module.exports = {
  fetchFromPostgres,
  fetchFromExternalProviders,
  formatServiceRecord,
  resolveCityInPostgres,
};
