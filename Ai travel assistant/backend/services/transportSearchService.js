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
  nzm: 'Delhi',
  anvt: 'Delhi',
  dec: 'Delhi',
  dee: 'Delhi',
  'new delhi': 'Delhi',
  'old delhi': 'Delhi',
  'delhi junction': 'Delhi',
  'hazrat nizamuddin': 'Delhi',
  'anand vihar': 'Delhi',
  'anand vihar terminal': 'Delhi',
  'delhi cantt': 'Delhi',
  'delhi sarai rohilla': 'Delhi',
  kuu: 'Bhuntar',
  ixc: 'Chandigarh',
  cdg: 'Chandigarh',
  'chandigarh junction': 'Chandigarh',
  'manali bus stand': 'Manali',
};

function normalizeCityQuery(raw) {
  const clean = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) return '';
  // Strip parenthesized codes like "(NDLS)" and trailing ", State" suffixes
  const stripped = clean
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .split(',')[0]
    .replace(/\s+/g, ' ')
    .trim();
  // Preserve "Delhi NCR" distinctly rather than collapsing all NCR cities into Delhi
  if (stripped.toLowerCase() === 'delhi ncr') {
    return 'Delhi NCR';
  }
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
  const isBookable = !isEnquiryOnly;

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

  const cleanType =
    transportType && String(transportType).toLowerCase() !== 'all'
      ? String(transportType).trim().toLowerCase()
      : null;

  const baseWhere = { is_active: true };
  if (cleanType) {
    baseWhere.transport_type = cleanType;
  }
  if (departureDate) {
    baseWhere[Op.or] = [{ travel_date: null }, { travel_date: departureDate }];
  } else {
    const today = new Date().toISOString().slice(0, 10);
    baseWhere[Op.or] = [{ travel_date: null }, { travel_date: { [Op.gte]: today } }];
  }

  const serviceInclude = [
    { model: TransportOperator, as: 'Operator', where: { is_active: true }, required: true },
    {
      model: TransportRoute,
      as: 'Route',
      where: { is_active: true },
      required: true,
      include: [
        { model: City, as: 'OriginCity' },
        { model: City, as: 'DestinationCity' },
      ],
    },
    { model: TransportStop, as: 'Stops' },
    { model: TransportFare, as: 'Fares' },
  ];

  // 1. Direct / seeded origin -> destination routes
  const directRoutes = await TransportRoute.findAll({
    where: {
      origin_city_id: originCity.id,
      destination_city_id: destCity.id,
      is_active: true,
    },
  });
  const directRouteIds = directRoutes.map((r) => r.id);

  let normalized = [];
  const seenIds = new Set();

  if (directRouteIds.length > 0) {
    const directRows = await TransportService.findAll({
      where: { ...baseWhere, route_id: { [Op.in]: directRouteIds } },
      include: serviceInclude,
    });
    directRows.forEach((row) => {
      const formatted = formatServiceRecord(row);
      seenIds.add(formatted.id);
      normalized.push(formatted);
    });
  }

  // 2. Intermediate stop matching (e.g. Delhi -> Mandi, Chandigarh -> Kullu along seeded corridors)
  const allActiveRows = await TransportService.findAll({
    where: baseWhere,
    include: serviceInclude,
  });

  const origLower = originCity.city_name.toLowerCase();
  const destLower = destCity.city_name.toLowerCase();

  allActiveRows.forEach((row) => {
    if (seenIds.has(row.id)) return;
    const formatted = formatServiceRecord(row);
    const stops = formatted.stops || [];
    if (stops.length < 2) return;

    const origStop = stops.find((s) => String(s.stop_city || '').trim().toLowerCase() === origLower);
    const destStop = stops.find((s) => String(s.stop_city || '').trim().toLowerCase() === destLower);
    if (origStop && destStop && origStop.stop_order < destStop.stop_order) {
      seenIds.add(formatted.id);
      normalized.push({
        ...formatted,
        departure_location: origStop.stop_name || formatted.departure_location,
        arrival_location: destStop.stop_name || formatted.arrival_location,
        departure_time: origStop.departure_time || origStop.arrival_time || formatted.departure_time,
        arrival_time: destStop.arrival_time || destStop.departure_time || formatted.arrival_time,
        stops: stops.filter((s) => s.stop_order >= origStop.stop_order && s.stop_order <= destStop.stop_order),
      });
    }
  });

  // 3. Two-hop connecting synthesis when no direct route exists (A -> Hub -> B)
  if (normalized.length === 0 && originCity.id !== destCity.id) {
    const leg1Candidates = await TransportService.findAll({
      where: {
        is_active: true,
        ...(departureDate
          ? { [Op.or]: [{ travel_date: null }, { travel_date: departureDate }] }
          : {}),
      },
      include: [
        { model: TransportOperator, as: 'Operator', where: { is_active: true }, required: true },
        {
          model: TransportRoute,
          as: 'Route',
          where: { origin_city_id: originCity.id, is_active: true },
          required: true,
          include: [
            { model: City, as: 'OriginCity' },
            { model: City, as: 'DestinationCity' },
          ],
        },
        { model: TransportStop, as: 'Stops' },
        { model: TransportFare, as: 'Fares' },
      ],
    });

    const leg2Candidates = await TransportService.findAll({
      where: {
        is_active: true,
        ...(departureDate
          ? { [Op.or]: [{ travel_date: null }, { travel_date: departureDate }] }
          : {}),
      },
      include: [
        { model: TransportOperator, as: 'Operator', where: { is_active: true }, required: true },
        {
          model: TransportRoute,
          as: 'Route',
          where: { destination_city_id: destCity.id, is_active: true },
          required: true,
          include: [
            { model: City, as: 'OriginCity' },
            { model: City, as: 'DestinationCity' },
          ],
        },
        { model: TransportStop, as: 'Stops' },
        { model: TransportFare, as: 'Fares' },
      ],
    });

    for (const l1Row of leg1Candidates) {
      const l1 = formatServiceRecord(l1Row);
      const hubId = l1.route?.destination_city?.id;
      const hubName = l1.route?.destination_city?.city_name;
      if (!hubId || hubId === originCity.id || hubId === destCity.id) continue;

      for (const l2Row of leg2Candidates) {
        const l2 = formatServiceRecord(l2Row);
        if (l2.route?.origin_city?.id !== hubId) continue;
        if (cleanType && l1.transport_type !== cleanType && l2.transport_type !== cleanType) continue;

        const totalFare = Math.round(l1.total_price + l2.total_price);
        const combinedMins = Math.round(l1.duration_minutes + l2.duration_minutes + 45);
        normalized.push({
          id: l1.id,
          service_name: `${l1.service_name} + ${l2.service_name} via ${hubName}`,
          transport_type: cleanType || l1.transport_type,
          operator: l1.operator,
          route: {
            id: l1.route?.id,
            distance_km: (l1.distance_km || 0) + (l2.distance_km || 0),
            estimated_duration_minutes: combinedMins,
            route_type: 'connecting',
            origin_city: l1.route?.origin_city,
            destination_city: l2.route?.destination_city,
          },
          departure_location: l1.departure_location,
          arrival_location: l2.arrival_location,
          departure_time: l1.departure_time,
          arrival_time: l2.arrival_time,
          duration_minutes: combinedMins,
          distance_km: (l1.distance_km || 0) + (l2.distance_km || 0),
          base_fare: Math.round(l1.base_fare + l2.base_fare),
          taxes: Math.round((l1.taxes || 0) + (l2.taxes || 0)),
          total_price: totalFare,
          currency: 'INR',
          available_seats:
            l1.available_seats !== null && l2.available_seats !== null
              ? Math.min(l1.available_seats, l2.available_seats)
              : l1.available_seats ?? l2.available_seats ?? null,
          travel_date: departureDate || null,
          data_source: l1.data_source,
          verification_status: l1.verification_status,
          is_sample: l1.is_sample || l2.is_sample,
          is_bookable: l1.is_bookable && l2.is_bookable,
          availability_status: l1.availability_status,
          cancellation_policy: l1.cancellation_policy,
          legs: [
            {
              mode: l1.transport_type,
              service_name: l1.service_name,
              from: hubName ? l1.route?.origin_city?.city_name : l1.departure_location,
              to: hubName,
              departure_location: l1.departure_location,
              arrival_location: l1.arrival_location,
              departure_time: l1.departure_time,
              arrival_time: l1.arrival_time,
              duration_minutes: l1.duration_minutes,
              fare: l1.total_price,
              transfer_note: `45m connection in ${hubName}`,
            },
            {
              mode: l2.transport_type,
              service_name: l2.service_name,
              from: hubName,
              to: l2.route?.destination_city?.city_name || l2.arrival_location,
              departure_location: l2.departure_location,
              arrival_location: l2.arrival_location,
              departure_time: l2.departure_time,
              arrival_time: l2.arrival_time,
              duration_minutes: l2.duration_minutes,
              fare: l2.total_price,
            },
          ],
          stops: [],
          fares: l1.fares,
          last_verified_at: l1.last_verified_at,
        });
      }
    }
  }

  // Respect verified passenger capacity when available_seats is explicitly set
  const pax = Math.max(1, Number(passengers) || 1);
  normalized = normalized.filter(
    (s) => s.available_seats === null || s.available_seats >= pax
  );

  // Accurate total_price filtering
  if (minPrice !== undefined && minPrice !== null && minPrice !== '') {
    const minP = Number(minPrice);
    if (Number.isFinite(minP)) {
      normalized = normalized.filter((s) => s.total_price >= minP);
    }
  }
  if (maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
    const maxP = Number(maxPrice);
    if (Number.isFinite(maxP)) {
      normalized = normalized.filter((s) => s.total_price <= maxP);
    }
  }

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
