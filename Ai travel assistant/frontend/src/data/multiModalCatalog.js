import { SAMPLE_ROUTES } from './routeExplorerData';

/**
 * Authoritative Station & Transit Hub Directory (offline/instant lookup fallback)
 */
export const STATION_DIRECTORY = [
  { station_code: 'NDLS', station_name: 'New Delhi Junction', city: 'New Delhi', state: 'Delhi', latitude: 28.6419, longitude: 77.2194, hasAirport: true, airportCode: 'DEL', platforms: 16, elevation: '216 m' },
  { station_code: 'BBS', station_name: 'Bhubaneswar', city: 'Bhubaneswar', state: 'Odisha', latitude: 20.2666, longitude: 85.8436, hasAirport: true, airportCode: 'BBI', platforms: 6, elevation: '45 m' },
  { station_code: 'SML', station_name: 'Shimla', city: 'Shimla', state: 'Himachal Pradesh', latitude: 31.1048, longitude: 77.1734, hasAirport: true, airportCode: 'SLV', platforms: 2, elevation: '2,076 m' },
  { station_code: 'KLK', station_name: 'Kalka', city: 'Kalka', state: 'Haryana', latitude: 30.838, longitude: 76.938, hasAirport: false, platforms: 5, elevation: '656 m' },
  { station_code: 'CSMT', station_name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai', state: 'Maharashtra', latitude: 18.9398, longitude: 72.8355, hasAirport: true, airportCode: 'BOM', platforms: 18, elevation: '14 m' },
  { station_code: 'MAO', station_name: 'Madgaon Junction', city: 'Goa', state: 'Goa', latitude: 15.2692, longitude: 73.9693, hasAirport: true, airportCode: 'GOI', platforms: 4, elevation: '16 m' },
  { station_code: 'THVM', station_name: 'Thivim', city: 'Panjim, Goa', state: 'Goa', latitude: 15.619, longitude: 73.841, hasAirport: true, airportCode: 'GOX', platforms: 3, elevation: '28 m' },
  { station_code: 'SBC', station_name: 'KSR Bengaluru City Junction', city: 'Bengaluru', state: 'Karnataka', latitude: 12.9781, longitude: 77.5697, hasAirport: true, airportCode: 'BLR', platforms: 10, elevation: '920 m' },
  { station_code: 'ERS', station_name: 'Ernakulam Junction', city: 'Kochi', state: 'Kerala', latitude: 9.9693, longitude: 76.2908, hasAirport: true, airportCode: 'COK', platforms: 6, elevation: '5 m' },
  { station_code: 'HWH', station_name: 'Howrah Junction', city: 'Kolkata', state: 'West Bengal', latitude: 22.5839, longitude: 88.3426, hasAirport: true, airportCode: 'CCU', platforms: 23, elevation: '9 m' },
  { station_code: 'BSB', station_name: 'Varanasi Junction', city: 'Varanasi', state: 'Uttar Pradesh', latitude: 25.3272, longitude: 82.9854, hasAirport: true, airportCode: 'VNS', platforms: 9, elevation: '80 m' },
  { station_code: 'IXL', station_name: 'Leh Kushok Bakula Hub', city: 'Leh Ladakh', state: 'Ladakh', latitude: 34.1359, longitude: 77.5465, hasAirport: true, airportCode: 'IXL', platforms: 1, elevation: '3,256 m' },
  { station_code: 'MAA', station_name: 'Puratchi Thalaivar Dr. MGR Central', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.0827, longitude: 80.2707, hasAirport: true, airportCode: 'MAA', platforms: 17, elevation: '6 m' },
  { station_code: 'IXZ', station_name: 'Port Blair Haddo Jetty', city: 'Port Blair', state: 'Andaman & Nicobar', latitude: 11.6854, longitude: 92.7191, hasAirport: true, airportCode: 'IXZ', platforms: 2, elevation: '12 m' },
  { station_code: 'HVL', station_name: 'Swaraj Dweep (Havelock) Jetty', city: 'Havelock Island', state: 'Andaman & Nicobar', latitude: 12.0369, longitude: 92.9866, hasAirport: false, platforms: 2, elevation: '3 m' },
];

function getDefaultClassesForRoute(route) {
  const hasAir = route.legs?.some((l) => l.mode === 'air');
  const hasRail = route.legs?.some((l) => l.mode === 'rail');
  const hasRoad = route.legs?.every((l) => l.mode === 'road');
  const hasFerry = route.legs?.every((l) => l.mode === 'transit');
  if (hasAir) return ['Economy', 'Premium Economy', 'Business'];
  if (hasRail) return ['CC', 'EC', '3A', '2A'];
  if (hasRoad) return ['Semi-Sleeper', 'Volvo AC'];
  if (hasFerry) return ['Standard Deck', 'Premium', 'Deluxe'];
  return ['Economy', 'Flex'];
}

/**
 * Additional single-mode and multi-modal routes so every transport tab
 * (Train, Flight, Bus, Ferry, Multi-Modal) has rich, inspectable results.
 */
export const EXTENDED_MULTIMODAL_ROUTES = [
  ...SAMPLE_ROUTES.map((r) => {
    const modeClasses = getDefaultClassesForRoute(r);
    return {
      ...r,
      serviceNumber: r.legs[0]?.carrier?.match(/\d{4,5}/)?.[0] || '12005',
      categoryTag: r.legs.length > 1 ? 'Multi-Modal' : 'Direct',
      classes: modeClasses,
      availableClasses: modeClasses,
      isBookableTrain: r.legs.length === 1 && r.legs[0].mode === 'rail',
    };
  }),
  {
    id: 'ndls-bbs-rajdhani',
    name: 'New Delhi → Bhubaneswar Rajdhani Express',
    tagline: 'Direct overnight premier rail corridor with verified IRCTC timings',
    badge: 'Premier Direct Rail',
    tier: 'Direct Rail',
    categoryTag: 'Fastest Rail',
    serviceNumber: '22824',
    isBookableTrain: true,
    classes: ['1A', '2A', '3A'],
    availableClasses: ['1A', '2A', '3A'],
    origin: {
      code: 'NDLS',
      city: 'New Delhi',
      country: 'India',
      lat: 28.6419,
      lng: 77.2194,
      elevation: '216 m',
    },
    destination: {
      code: 'BBS',
      city: 'Bhubaneswar',
      country: 'India',
      lat: 20.2666,
      lng: 85.8436,
      elevation: '45 m',
    },
    totalDistanceKm: 1796,
    totalDurationMin: 1410,
    estimatedCostInr: 3180,
    reliabilityScore: 97.1,
    cameraFocus: { lat: 24.4, lng: 81.5, distance: 7.2 },
    legs: [
      {
        id: 'leg-nb-1',
        index: 0,
        mode: 'rail',
        trainNumber: '22824',
        carrier: 'Bhubaneswar Tejas Rajdhani (22824)',
        from: { code: 'NDLS', name: 'New Delhi Junction', lat: 28.6419, lng: 77.2194, elevation: '216 m', departure: '17:00' },
        to: { code: 'BBS', name: 'Bhubaneswar Station', lat: 20.2666, lng: 85.8436, elevation: '45 m', arrival: '16:30 +1' },
        distanceKm: 1796,
        durationMin: 1410,
        costInr: 3180,
        tier: '3A / 2A / 1A LHB',
        transferBufferMin: 0,
        stops: [
          { code: 'NDLS', name: 'New Delhi', time: '17:00', day: 1 },
          { code: 'CNB', name: 'Kanpur Central', time: '21:55', day: 1 },
          { code: 'GAYA', name: 'Gaya Junction', time: '03:55', day: 2 },
          { code: 'TATA', name: 'Tatanagar', time: '08:50', day: 2 },
          { code: 'BBS', name: 'Bhubaneswar', time: '16:30', day: 2 },
        ],
        notes: 'Catering included; LHB Tejas rake with real-time GPS telemetry.',
      },
    ],
  },
  {
    id: 'ndls-bbs-air-express',
    name: 'New Delhi → Bhubaneswar Air + Metro Link',
    tagline: 'Non-stop A320neo air hop paired with Bhubaneswar city transit',
    badge: 'Fastest Air',
    tier: 'Priority Air',
    categoryTag: 'Fastest',
    serviceNumber: 'AI-473',
    isBookableTrain: false,
    classes: ['Economy', 'Premium Economy', 'Business'],
    availableClasses: ['Economy', 'Premium Economy', 'Business'],
    origin: {
      code: 'DEL',
      city: 'New Delhi',
      country: 'India',
      lat: 28.5562,
      lng: 77.1,
      elevation: '237 m',
    },
    destination: {
      code: 'BBI',
      city: 'Bhubaneswar',
      country: 'India',
      lat: 20.2444,
      lng: 85.8178,
      elevation: '42 m',
    },
    totalDistanceKm: 1298,
    totalDurationMin: 245,
    estimatedCostInr: 5890,
    reliabilityScore: 95.8,
    cameraFocus: { lat: 24.4, lng: 81.5, distance: 7.0 },
    legs: [
      {
        id: 'leg-nba-1',
        index: 0,
        mode: 'transit',
        carrier: 'Delhi Airport Express Metro',
        from: { code: 'NDLS', name: 'New Delhi Station', lat: 28.6419, lng: 77.2194, elevation: '216 m', departure: '06:30' },
        to: { code: 'DEL', name: 'IGI Airport Terminal 3', lat: 28.5562, lng: 77.1, elevation: '237 m', arrival: '06:52' },
        distanceKm: 22,
        durationMin: 22,
        costInr: 60,
        tier: 'Express Metro',
        transferBufferMin: 55,
        notes: 'High-frequency express metro with direct T3 concourse walkway.',
      },
      {
        id: 'leg-nba-2',
        index: 1,
        mode: 'air',
        carrier: 'Air India / IndiGo Direct (AI-473)',
        from: { code: 'DEL', name: 'IGI Airport Terminal 3', lat: 28.5562, lng: 77.1, elevation: '237 m', departure: '07:47' },
        to: { code: 'BBI', name: 'Biju Patnaik Intl (BBI)', lat: 20.2444, lng: 85.8178, elevation: '42 m', arrival: '09:57' },
        distanceKm: 1270,
        durationMin: 130,
        costInr: 5650,
        tier: 'Economy Standard',
        transferBufferMin: 18,
        notes: 'Zero layover; 15 kg check-in allowance included.',
      },
      {
        id: 'leg-nba-3',
        index: 2,
        mode: 'road',
        carrier: 'Mo Bus Airport Express Shuttle',
        from: { code: 'BBI', name: 'Biju Patnaik Intl (BBI)', lat: 20.2444, lng: 85.8178, elevation: '42 m', departure: '10:15' },
        to: { code: 'BBS', name: 'Master Canteen / Bhubaneswar Hub', lat: 20.2666, lng: 85.8436, elevation: '45 m', arrival: '10:35' },
        distanceKm: 6,
        durationMin: 20,
        costInr: 180,
        tier: 'AC Shuttle',
        transferBufferMin: 0,
        notes: 'Direct transit to Bhubaneswar central rail & business district.',
      },
    ],
  },
  {
    id: 'ndls-sml-volvo',
    name: 'New Delhi → Shimla Overnight Volvo Coach',
    tagline: 'Direct budget AC sleeper/semi-sleeper highway corridor via Chandigarh',
    badge: 'Best Value Bus',
    tier: 'Economy',
    categoryTag: 'Cheapest',
    serviceNumber: 'HRTC-904',
    isBookableTrain: false,
    classes: ['Semi-Sleeper', 'Volvo AC'],
    availableClasses: ['Semi-Sleeper', 'Volvo AC'],
    origin: {
      code: 'ISBT',
      city: 'New Delhi',
      country: 'India',
      lat: 28.6675,
      lng: 77.2273,
      elevation: '216 m',
    },
    destination: {
      code: 'SML',
      city: 'Shimla',
      country: 'India',
      lat: 31.1048,
      lng: 77.1734,
      elevation: '2,276 m',
    },
    totalDistanceKm: 356,
    totalDurationMin: 525,
    estimatedCostInr: 1180,
    reliabilityScore: 91.5,
    cameraFocus: { lat: 29.9, lng: 77.15, distance: 5.9 },
    legs: [
      {
        id: 'leg-bs-1',
        index: 0,
        mode: 'road',
        carrier: 'HRTC Himsuta Volvo 9600',
        from: { code: 'ISBT', name: 'Kashmere Gate ISBT, Delhi', lat: 28.6675, lng: 77.2273, elevation: '216 m', departure: '21:30' },
        to: { code: 'CHD', name: 'Chandigarh Sector 43 Hub', lat: 30.7165, lng: 76.7438, elevation: '321 m', arrival: '02:15 +1' },
        distanceKm: 245,
        durationMin: 285,
        costInr: 760,
        tier: 'Volvo Multi-Axle',
        transferBufferMin: 15,
        notes: 'Highway rest halt at Murthal; live GPS coach telemetry.',
      },
      {
        id: 'leg-bs-2',
        index: 1,
        mode: 'road',
        carrier: 'HRTC Himalayan Express Coach',
        from: { code: 'CHD', name: 'Chandigarh Sector 43 Hub', lat: 30.7165, lng: 76.7438, elevation: '321 m', departure: '02:30 +1' },
        to: { code: 'SML', name: 'Shimla Tutikandi Terminal', lat: 31.0942, lng: 77.1476, elevation: '2,050 m', arrival: '06:15 +1' },
        distanceKm: 111,
        durationMin: 225,
        costInr: 420,
        tier: 'Hill-Spec Coach',
        transferBufferMin: 0,
        notes: 'Ascends Himalayan NH-5 expressway into Shimla.',
      },
    ],
  },
  {
    id: 'portblair-havelock-ferry',
    name: 'Port Blair → Havelock High-Speed Ferry',
    tagline: 'Andaman Sea Makruzz catamaran maritime corridor',
    badge: 'Maritime Ferry',
    tier: 'Coastal Cruiser',
    categoryTag: 'Direct Ferry',
    serviceNumber: 'MKZ-201',
    isBookableTrain: false,
    classes: ['Premium', 'Deluxe', 'Royal'],
    availableClasses: ['Premium', 'Deluxe', 'Royal'],
    origin: {
      code: 'IXZ',
      city: 'Port Blair',
      country: 'India',
      lat: 11.6854,
      lng: 92.7191,
      elevation: '12 m',
    },
    destination: {
      code: 'HVL',
      city: 'Havelock Island',
      country: 'India',
      lat: 12.0369,
      lng: 92.9866,
      elevation: '3 m',
    },
    totalDistanceKm: 58,
    totalDurationMin: 95,
    estimatedCostInr: 1650,
    reliabilityScore: 96.2,
    cameraFocus: { lat: 11.86, lng: 92.85, distance: 5.1 },
    legs: [
      {
        id: 'leg-pb-1',
        index: 0,
        mode: 'transit',
        carrier: 'Makruzz Gold Catamaran',
        from: { code: 'IXZ', name: 'Haddo Wharf Jetty, Port Blair', lat: 11.6854, lng: 92.7191, elevation: '2 m', departure: '08:00' },
        to: { code: 'HVL', name: 'Swaraj Dweep (Havelock) Jetty', lat: 12.0369, lng: 92.9866, elevation: '3 m', arrival: '09:35' },
        distanceKm: 58,
        durationMin: 95,
        costInr: 1650,
        tier: 'Premium Deck',
        transferBufferMin: 0,
        notes: 'Port authority boarding opens 45 min prior; calm sea corridor.',
      },
    ],
  },
];

const CLASS_MULTIPLIERS = {
  'All Classes': 1.0,
  SL: 0.55,
  'Sleeper (SL)': 0.55,
  '3E': 0.88,
  '3A': 1.0,
  '3A Economy AC': 1.0,
  CC: 0.92,
  'Chair Car (CC)': 0.92,
  EC: 1.45,
  'Executive Chair (EC)': 1.45,
  '2A': 1.42,
  '2A Tier AC': 1.42,
  '1A': 2.35,
  '1A First AC': 2.35,
  Economy: 1.0,
  'Premium Economy': 1.35,
  Flex: 1.22,
  Business: 2.15,
  'First Class': 2.8,
  'Semi-Sleeper': 0.85,
  'Luxury Semi-Sleeper': 1.0,
  'Volvo AC': 1.0,
  'Volvo AC Sleeper': 1.15,
  'AC Seater': 0.9,
  'Express Non-AC': 0.65,
  'Standard Deck': 0.85,
  'High-Speed Catamaran': 1.0,
  'Premium Cruise': 1.3,
  'Private Cabin': 1.85,
  Premium: 1.0,
  Deluxe: 1.3,
  Royal: 1.75,
};

/**
 * Deterministic Fare Calculator breaking down base fare, reservations, taxes & multi-leg totals.
 */
export function calculateFareBreakdown(route, { travelClass = '3A', passengers = 1 } = {}) {
  if (!route) return null;
  const pax = Math.max(1, Number(passengers) || 1);
  const mult = CLASS_MULTIPLIERS[travelClass] || 1.0;

  const legs = route.legs || [];
  // Apply class multiplier to the highest-fare primary leg (rather than always index 0, which may be a short feeder shuttle)
  let primaryLegIdx = 0;
  let maxLegCost = -1;
  legs.forEach((leg, idx) => {
    const c = Number(leg.costInr || 0);
    if (c > maxLegCost) {
      maxLegCost = c;
      primaryLegIdx = idx;
    }
  });

  const legItems = legs.map((leg, idx) => {
    const rawCost = Number(leg.costInr || 500);
    const scaledBase = Math.round((idx === primaryLegIdx ? rawCost * mult : rawCost) * pax);
    return {
      id: leg.id,
      label: `${leg.from.code} → ${leg.to.code}`,
      mode: leg.mode,
      carrier: leg.carrier,
      amount: scaledBase,
    };
  });

  const baseTotal = legItems.reduce((sum, item) => sum + item.amount, 0);
  const serviceFee = Math.round(baseTotal * 0.025);
  const taxes = Math.round(baseTotal * 0.05);
  const grandTotal = baseTotal + serviceFee + taxes;

  return {
    passengers: pax,
    travelClass,
    legItems,
    baseTotal,
    serviceFee,
    taxes,
    grandTotal,
    perPassenger: Math.round(grandTotal / pax),
  };
}

/**
 * Heuristic AI Forecast builder used when FastAPI / Express AI endpoints are unreachable or user is unauthenticated.
 */
export function buildHeuristicForecasts(route, { travelDate } = {}) {
  if (!route) return null;
  const primaryLeg = route.legs?.[0] || {};
  const seed = (route.id || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const isAir = primaryLeg.mode === 'air';
  const isHighAlt = route.id?.includes('leh') || route.id?.includes('shimla');

  const delayProb = isHighAlt ? 28 : isAir ? 18 : 14 + (seed % 19);
  const expArrDelay = delayProb > 25 ? 18 : delayProb > 18 ? 9 : 4;
  const crowdPct = 42 + (seed % 42);
  const occupancyPct = 58 + (seed % 34);
  const baseFare = route.estimatedCostInr || 2000;
  const fareDeltaPct = occupancyPct > 78 ? 14 : occupancyPct > 65 ? 7 : -4;
  const forecasted7d = Math.round(baseFare * (1 + fareDeltaPct / 100));

  return {
    source: 'heuristic',
    travelDate: travelDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    delay: {
      riskLevel: delayProb >= 28 ? 'Moderate' : 'Low',
      probability: delayProb,
      expectedArrivalDelayMins: expArrDelay,
      expectedDepartureDelayMins: Math.max(0, Math.round(expArrDelay * 0.5)),
      confidence: 88,
      explanation: isHighAlt
        ? 'Mountain corridor weather & gradient checks factored into buffer.'
        : 'Historical corridor punctuality shows strong on-time adherence.',
    },
    crowd: {
      level: crowdPct >= 72 ? 'High' : crowdPct >= 50 ? 'Moderate' : 'Low',
      expectedPercent: crowdPct,
      platformCongestionPercent: Math.max(20, crowdPct - 8),
      peakTimeAlert: crowdPct >= 72,
    },
    occupancy: {
      percent: occupancyPct,
      availabilityProbability: Math.max(18, 100 - Math.round(occupancyPct * 0.65)),
      seatDemand: occupancyPct >= 75 ? 'High' : 'Medium',
      status: occupancyPct >= 82 ? 'Limited Seats / RAC Watch' : 'Seats Available',
    },
    fare: {
      currentFare: baseFare,
      forecasted7d,
      deltaPercent: fareDeltaPct,
      demandLevel: occupancyPct >= 75 ? 'High' : 'Moderate',
      recommendation: fareDeltaPct > 5 ? 'Book Now — Fare Rising' : 'Stable Window',
    },
  };
}

/**
 * Fallback live train running status timeline when Express live-status API is offline.
 */
export function buildFallbackTrainStatus(trainNumber, route) {
  const num = String(trainNumber || route?.serviceNumber || '12005');
  const firstLeg = route?.legs?.find((l) => l.mode === 'rail') || route?.legs?.[0];
  const stops = firstLeg?.stops || [
    { code: firstLeg?.from?.code || 'NDLS', name: firstLeg?.from?.name || 'Origin Junction', time: '07:40', day: 1 },
    { code: 'UMB', name: 'Ambala Cantt Junction', time: '10:22', day: 1 },
    { code: 'CDG', name: 'Chandigarh Junction', time: '11:05', day: 1 },
    { code: firstLeg?.to?.code || 'KLK', name: firstLeg?.to?.name || 'Destination Terminal', time: '11:45', day: 1 },
  ];

  return {
    source: 'simulated',
    train_number: num,
    train_name: firstLeg?.carrier || `Express Service (${num})`,
    running_status: 'On Time (+3 min variance)',
    delay_minutes: 3,
    current_station_index: Math.min(1, stops.length - 1),
    current_station: stops[Math.min(1, stops.length - 1)]?.name,
    runs_on: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    timeline: stops.map((s, idx) => ({
      stop_sequence: idx + 1,
      station_code: s.code,
      station_name: s.name,
      scheduled_arrival: s.time,
      expected_arrival: s.time,
      day_count: s.day || 1,
      platform: (idx % 4) + 1,
      status: idx === 0 ? 'Departed' : idx === 1 ? 'At Station' : 'Upcoming',
    })),
  };
}
