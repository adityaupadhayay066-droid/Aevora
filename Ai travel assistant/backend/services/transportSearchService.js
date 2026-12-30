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
  'manali halt': 'Manali',
  mnli: 'Manali',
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

const TRANSIT_SUFFIX_REGEX =
  /\s+(halt|jn\.?|junction|terminal|cantt\.?|cantonment|bus\s+stand|isbt|airport|railway\s+station|station|central|town)$/i;

function extractParenCode(raw) {
  const match = String(raw || '').match(/\(([A-Za-z0-9]{2,6})\)/);
  return match ? match[1].toLowerCase() : null;
}

async function findCityByExactNameOrCode(term) {
  const lower = String(term || '').trim().toLowerCase();
  if (!lower) return null;
  return City.findOne({
    where: {
      [Op.or]: [
        sequelize.where(sequelize.fn('LOWER', sequelize.col('city_name')), lower),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('airport_code')), lower),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('railway_station_code')), lower),
      ],
    },
  });
}

async function resolveCityInPostgres(query) {
  const raw = String(query || '').trim().replace(/\s+/g, ' ');
  if (!raw) return null;

  // Preserve "Delhi NCR" distinctly rather than collapsing all NCR cities into Delhi
  const strippedCheck = raw.replace(/\s*\([^)]*\)\s*/g, ' ').split(',')[0].replace(/\s+/g, ' ').trim();
  if (strippedCheck.toLowerCase() === 'delhi ncr') {
    return findCityByExactNameOrCode('Delhi NCR');
  }

  // 1. Exact match on normalized name / alias / code
  const clean = normalizeCityQuery(raw);
  let city = await findCityByExactNameOrCode(clean);
  if (city) return city;

  // 2. Try parenthesized station/airport code (e.g. "Delhi Anand Vihar (ANVT)", "Bhuntar (KUU)")
  const parenCode = extractParenCode(raw);
  if (parenCode) {
    const codeTarget = CITY_CODE_ALIASES[parenCode] || parenCode;
    city = await findCityByExactNameOrCode(codeTarget);
    if (city) return city;
  }

  // 3. Strip common generic transit suffixes (Halt, Jn, Junction, Cantt, Terminal, Bus Stand, ISBT, Airport...)
  const baseName = clean.replace(TRANSIT_SUFFIX_REGEX, '').trim();
  if (baseName && baseName.toLowerCase() !== clean.toLowerCase()) {
    const aliasBase = CITY_CODE_ALIASES[baseName.toLowerCase()] || baseName;
    city = await findCityByExactNameOrCode(aliasBase);
    if (city) return city;
  }

  return null;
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

function calcSegmentDurationMinutes(depTime, arrTime, fallbackMinutes) {
  const d = parseDepartureMinutes(depTime);
  const a = parseDepartureMinutes(arrTime);
  if (d >= 9999 || a >= 9999) return fallbackMinutes;
  let diff = a - d;
  if (diff <= 0) diff += 1440;
  return diff;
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

    const origIdx = stops.findIndex((s) => String(s.stop_city || '').trim().toLowerCase() === origLower);
    const destIdx = stops.findIndex((s) => String(s.stop_city || '').trim().toLowerCase() === destLower);
    if (origIdx === -1 || destIdx === -1 || origIdx >= destIdx) return;

    const origStop = stops[origIdx];
    const destStop = stops[destIdx];

    // Prevent flight services (e.g. DEL -> KUU + cab) from appearing for purely road-tail segments (e.g. Kullu -> Manali)
    if (formatted.transport_type === 'flight' && Array.isArray(formatted.legs)) {
      const flightLeg = formatted.legs.find((l) => String(l.mode || '').toLowerCase() === 'flight');
      if (flightLeg) {
        const flightEndIdx = stops.findIndex(
          (s) =>
            String(flightLeg.to || '').toLowerCase().includes(String(s.stop_city || '').toLowerCase()) ||
            String(s.stop_name || '').toLowerCase().includes('airport')
        );
        if (flightEndIdx !== -1 && origIdx >= flightEndIdx) {
          return;
        }
      }
    }

    const totalStopsSpan = Math.max(1, stops.length - 1);
    const segmentRatio = Math.max(0.1, (destIdx - origIdx) / totalStopsSpan);
    const segDepTime = origStop.departure_time || origStop.arrival_time || formatted.departure_time;
    const segArrTime = destStop.arrival_time || destStop.departure_time || formatted.arrival_time;
    const segDuration = calcSegmentDurationMinutes(
      segDepTime,
      segArrTime,
      Math.max(15, Math.round(formatted.duration_minutes * segmentRatio))
    );
    const segBaseFare = Math.max(50, Math.round(formatted.base_fare * segmentRatio));
    const segTaxes = Math.round((formatted.taxes || 0) * segmentRatio);
    const segTotalPrice = Math.max(50, Math.round(formatted.total_price * segmentRatio));
    const segDistance = formatted.distance_km
      ? Math.max(5, Math.round(formatted.distance_km * segmentRatio))
      : null;

    seenIds.add(formatted.id);
    normalized.push({
      ...formatted,
      departure_location: origStop.stop_name || formatted.departure_location,
      arrival_location: destStop.stop_name || formatted.arrival_location,
      departure_time: segDepTime,
      arrival_time: segArrTime,
      duration_minutes: segDuration,
      distance_km: segDistance,
      base_fare: segBaseFare,
      taxes: segTaxes,
      total_price: segTotalPrice,
      is_partial_segment: true,
      fares: (formatted.fares || []).map((f) => ({
        ...f,
        base_price: Math.max(50, Math.round(f.base_price * segmentRatio)),
        taxes: Math.round((f.taxes || 0) * segmentRatio),
        total_price: Math.max(50, Math.round(f.total_price * segmentRatio)),
      })),
      stops: stops.slice(origIdx, destIdx + 1),
    });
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
          id: `conn-${l1.id}-${l2.id}`,
          is_connecting_combo: true,
          leg_service_ids: [l1.id, l2.id],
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

const {
  RoutePlanningService,
  CityDataService,
} = require('./travelDatasetService');

/**
 * Integration point for future authorized external provider APIs
 * (IRCTC-approved partners, HRTC, authorized bus/flight/cab APIs).
 * Returns empty until live provider credentials are configured.
 */
async function fetchFromExternalProviders() {
  return [];
}

function formatCsvRouteAsService(rt, requestedType) {
  const firstMode =
    requestedType && requestedType !== 'all'
      ? requestedType
      : (rt.available_modes && rt.available_modes[0] ? rt.available_modes[0].toLowerCase() : 'bus');

  const durationMins =
    rt.indicative_duration_min_hours !== null && rt.indicative_duration_min_hours !== undefined
      ? Math.round(rt.indicative_duration_min_hours * 60)
      : 0;

  const minPrice = rt.indicative_price_min_inr !== null ? Math.round(rt.indicative_price_min_inr) : 0;
  const maxPrice = rt.indicative_price_max_inr !== null ? Math.round(rt.indicative_price_max_inr) : minPrice;

  return {
    id: `csv-ref-${rt.route_id}`,
    route_id: rt.route_id,
    service_name: rt.route_name,
    transport_type: firstMode,
    available_modes: rt.available_modes || [],
    operator: {
      operator_name: 'CSV Reference Corridor (Not Live Inventory)',
      transport_type: firstMode,
    },
    route: {
      id: rt.route_id,
      distance_km: null,
      estimated_duration_minutes: durationMins,
      route_type: rt.legs_count > 1 ? 'connecting' : 'direct',
      origin_city: { city_name: rt.origin_city, state: rt.state },
      destination_city: { city_name: rt.destination_city, state: rt.state },
    },
    departure_location: rt.origin_city,
    arrival_location: rt.destination_city,
    departure_time: 'Reference Schedule',
    arrival_time: 'Reference Schedule',
    duration_minutes: durationMins,
    indicative_duration_min_hours: rt.indicative_duration_min_hours,
    indicative_duration_max_hours: rt.indicative_duration_max_hours,
    distance_km: null,
    base_fare: minPrice,
    taxes: 0,
    total_price: minPrice,
    price_min_inr: rt.indicative_price_min_inr,
    price_max_inr: rt.indicative_price_max_inr,
    price_display:
      rt.indicative_price_min_inr !== null
        ? rt.indicative_price_max_inr && rt.indicative_price_max_inr !== rt.indicative_price_min_inr
          ? `INR ${rt.indicative_price_min_inr.toLocaleString('en-IN')} - ${rt.indicative_price_max_inr.toLocaleString('en-IN')} (Indicative)`
          : `INR ${rt.indicative_price_min_inr.toLocaleString('en-IN')} (Indicative)`
        : 'Not Available in Dataset',
    currency: 'INR',
    available_seats: null,
    travel_date: null,
    data_source: 'csv_reference',
    data_status: rt.data_status,
    verification_status: rt.verification_status,
    is_sample: false,
    is_reference_only: true,
    is_bookable: false,
    is_connecting_combo: rt.legs_count > 1,
    transfer_locations: rt.transfer_locations || [],
    stopover_city: rt.stopover_city || null,
    continuity_valid: rt.continuity_valid,
    availability_status: rt.data_status,
    notes: rt.notes,
    legs: (rt.legs || []).map((l) => ({
      leg_no: l.leg_no,
      mode: (l.options && l.options[0]?.mode ? l.options[0].mode.toLowerCase() : firstMode),
      service_name: `${l.from} → ${l.to}`,
      from: l.from,
      to: l.to,
      duration_hours: l.duration_hours || 'Not Available',
      options: l.options || [],
    })),
    stops: [],
    fares: [],
    last_verified_at: null,
  };
}

async function searchUnifiedTransport(params) {
  const dbData = await fetchFromPostgres(params);
  const externalResults = await fetchFromExternalProviders(params);

  let csvRoutes = [];
  try {
    const csvSearch = await RoutePlanningService.searchRoutes({
      origin: params.origin,
      destination: params.destination,
      mode: params.transportType,
    });
    csvRoutes = (csvSearch.routes || []).map((rt) => formatCsvRouteAsService(rt, params.transportType));
  } catch (err) {
    console.warn('[TransportSearch] CSV route lookup failed:', err.message);
  }

  // Filter CSV routes by price if requested and price is known
  if (params.minPrice !== undefined && params.minPrice !== null && params.minPrice !== '') {
    const minP = Number(params.minPrice);
    if (Number.isFinite(minP)) {
      csvRoutes = csvRoutes.filter((r) => r.price_min_inr === null || r.price_min_inr >= minP);
    }
  }
  if (params.maxPrice !== undefined && params.maxPrice !== null && params.maxPrice !== '') {
    const maxP = Number(params.maxPrice);
    if (Number.isFinite(maxP)) {
      csvRoutes = csvRoutes.filter((r) => r.price_min_inr === null || r.price_min_inr <= maxP);
    }
  }

  // Resolve city metadata from CSV if PostgreSQL did not have the city
  let originCity = dbData.originCity;
  let destinationCity = dbData.destinationCity;
  if (!originCity) {
    const resolvedOrig = await CityDataService.resolve(params.origin);
    if (resolvedOrig.length > 0) {
      originCity = {
        city_name: resolvedOrig[0].name,
        state: resolvedOrig[0].state,
        airport_code: resolvedOrig[0].airport_code,
        railway_station_code: resolvedOrig[0].railway_station_code,
        latitude: resolvedOrig[0].latitude,
        longitude: resolvedOrig[0].longitude,
      };
    }
  }
  if (!destinationCity) {
    const resolvedDest = await CityDataService.resolve(params.destination);
    if (resolvedDest.length > 0) {
      destinationCity = {
        city_name: resolvedDest[0].name,
        state: resolvedDest[0].state,
        airport_code: resolvedDest[0].airport_code,
        railway_station_code: resolvedDest[0].railway_station_code,
        latitude: resolvedDest[0].latitude,
        longitude: resolvedDest[0].longitude,
      };
    }
  }

  const dbList = dbData.results || [];
  const shouldIncludeCsv = dbList.length === 0 || params.includeReference === true;
  const combinedResults = shouldIncludeCsv
    ? [...externalResults, ...dbList, ...csvRoutes]
    : [...externalResults, ...dbList];
  const totalCount = combinedResults.length;

  let noDataInfo = null;
  if (totalCount === 0) {
    noDataInfo = {
      reason: 'NO_VERIFIED_ROUTE',
      message: `No verified direct or connecting route information is currently available for ${params.origin} to ${params.destination}.`,
      origin_resolved: Boolean(originCity),
      destination_resolved: Boolean(destinationCity),
    };
  }

  return {
    originCity,
    destinationCity,
    results: combinedResults,
    liveCount: externalResults.length + (dbData.results || []).length,
    referenceCount: csvRoutes.length,
    externalCount: externalResults.length,
    totalCount,
    page: dbData.page || 1,
    totalPages: Math.max(1, dbData.totalPages || 1),
    no_data_info: noDataInfo,
  };
}

module.exports = {
  fetchFromPostgres,
  fetchFromExternalProviders,
  searchUnifiedTransport,
  formatServiceRecord,
  resolveCityInPostgres,
};
