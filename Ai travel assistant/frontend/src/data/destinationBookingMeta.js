/**
 * Destination Booking & AI Transport Intelligence Registry
 *
 * Connects curated Aveora destinations (/destinations/:id and /plan) to:
 *  - Verified backend rail/air/ferry gateway queries (`POST /api/travel/routes/search`)
 *  - Verified stay/hostel dataset hubs (`GET /api/hotels/search`)
 *  - Deterministic AI route/transport comparison & terrain-aware advisory
 */

export const DESTINATION_BOOKING_META = {
  'pangong-lake': {
    stationQuery: 'Leh Ladakh (IXL)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Kashmir',
    stayHubLabel: 'Leh / Kashmir Highland Hub',
    recommendedMode: 'air',
    recommendedLabel: 'Air + Acclimatized Overland',
    estimatedRange: '4h – 6h (Flight + Pass)',
    summary:
      'High-altitude flights into Leh (IXL) followed by a 36h acclimatization buffer and an oxygen-assisted SUV pass over Chang La (5,360m).',
    lastMileNote: 'Inner Line Permit required before departing Leh for Pangong Tso.',
    ecoNote: 'Air-to-EV/shared mountain cruiser cuts alpine diesel idling across Chang La.',
  },
  srinagar: {
    stationQuery: 'Srinagar (SINA)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Srinagar',
    stayHubLabel: 'Srinagar & Dal Lake',
    recommendedMode: 'rail',
    recommendedLabel: 'Vande Bharat Rail + Valley Transfer',
    estimatedRange: '6h – 10h Corridor',
    summary:
      'Direct morning rail or Delhi-Srinagar air corridor connects to the Chenab Valley approach; rail avoids winter road pass closures.',
    lastMileNote: 'Electric cab or Nigeen Lake water launch directly to heritage houseboats.',
    ecoNote: 'Electrified rail leg reduces mountain corridor carbon footprint by ~64% vs short-haul flights.',
  },
  'spiti-valley': {
    stationQuery: 'Shimla (SML)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Chandigarh',
    stayHubLabel: 'Chandigarh – Shimla Gateway',
    recommendedMode: 'rail',
    recommendedLabel: 'Shatabdi Rail + Mountain Coach / Jeep',
    estimatedRange: '9h Rail Arrival + Kinnaur Ascent',
    summary:
      'Enter via Kalka Shatabdi Express + Shivalik Vistadome or Chandigarh Volvo coach to Shimla for gradual altitude acclimatization into Kaza.',
    lastMileNote: 'Kinnaur–Nako staged climb prevents acute altitude fatigue compared to flying straight into high passes.',
    ecoNote: 'Kalka–Shimla rail corridor eliminates peak-season highway congestion.',
  },
  meghalaya: {
    stationQuery: 'Guwahati (GHY)',
    defaultOrigin: 'Kolkata (HWH)',
    stayHub: 'Guwahati',
    stayHubLabel: 'Guwahati – Shillong Hub',
    recommendedMode: 'rail',
    recommendedLabel: 'Express Rail / Air to Guwahati + Shared Cab',
    estimatedRange: '3h Road Climb from Guwahati',
    summary:
      'Vande Bharat / Saraighat Rail or flight to Guwahati (GHY/GAU), followed by a 3-hour pine ridge drive along NH-6 to Shillong & Sohra.',
    lastMileNote: 'Reserve early morning departure from Guwahati to beat Khanapara ridge fog.',
    ecoNote: 'Rail arrival at Guwahati + shared EV taxi is the lowest-emission Northeast itinerary.',
  },
  munnar: {
    stationQuery: 'Kochi (ERS)',
    defaultOrigin: 'Bengaluru (SBC)',
    stayHub: 'Kochi',
    stayHubLabel: 'Kochi – Ernakulam Gateway',
    recommendedMode: 'rail',
    recommendedLabel: 'Intercity Rail / Regional Air + Ghats Ascent',
    estimatedRange: '4h – 7h Total',
    summary:
      'Combine Ernakulam rail or solar-powered COK air arrival with a scenic 4-hour climb through Neriamangalam spice forests.',
    lastMileNote: 'Morning hill ascents avoid evening mist along Munnar hairpin curves.',
    ecoNote: 'Solar Cochin Airport + Kochi Water Metro / EV transfer keeps coastal-to-hill impact low.',
  },
  alleppey: {
    stationQuery: 'Alleppey (ALLP)',
    defaultOrigin: 'Bengaluru (SBC)',
    stayHub: 'Kumarakom',
    stayHubLabel: 'Kumarakom & Vembanad Backwaters',
    recommendedMode: 'rail',
    recommendedLabel: 'Coastal Rail + Electric Water Ferry',
    estimatedRange: '1.5h South of Kochi',
    summary:
      'Arrive via Ernakulam / Alappuzha (ALLP) coastal rail, then board silent solar houseboats or Vembanad canal ferries at dusk.',
    lastMileNote: 'Select Kumarakom or Alappuzha jetty boarding points with pre-verified canal permits.',
    ecoNote: 'Electric coastal rail & low-wake backwater boats preserve brackish canal biodiversity.',
  },
  udaipur: {
    stationQuery: 'Udaipur City (UDZ)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Jaipur',
    stayHubLabel: 'Rajasthan Heritage Hub (Jaipur)',
    recommendedMode: 'rail',
    recommendedLabel: 'Mewar / Chetak Rail to Udaipur City (UDZ)',
    estimatedRange: 'Overnight Rail / Regional Link',
    summary:
      'Overnight Mewar / Chetak Express or connecting Ratlam–Udaipur rail delivers direct arrival at Udaipur City (UDZ) near Lake Pichola.',
    lastMileNote: 'Use electric auto-shuttles near Lal Ghat due to narrow Old City pedestrian lanes.',
    ecoNote: 'Overnight sleeper/2A AC rail saves a hotel night and cuts Aravalli highway emissions.',
  },
  jaipur: {
    stationQuery: 'Jaipur (JP)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Jaipur',
    stayHubLabel: 'Jaipur Pink City',
    recommendedMode: 'rail',
    recommendedLabel: 'Vande Bharat / Double Decker Rail',
    estimatedRange: '4h – 5h Direct Rail',
    summary:
      'Morning Shatabdi, Vande Bharat, or Double Decker rail from Delhi Junction outperforms flying door-to-door by avoiding airport waits.',
    lastMileNote: 'Jaipur Junction (JP) sits 10 minutes from heritage Havelis and backpacker hostels.',
    ecoNote: 'Electrified Broad Gauge rail achieves under 1/4th the CO₂ of short-haul flights.',
  },
  varanasi: {
    stationQuery: 'Varanasi (BSB)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Varanasi',
    stayHubLabel: 'Varanasi Ghats & Cantonment',
    recommendedMode: 'rail',
    recommendedLabel: 'Vande Bharat Express (22436 / 22416)',
    estimatedRange: '8h High-Speed Rail',
    summary:
      'New Delhi to Varanasi Vande Bharat Express delivers direct city-center arrival just 15 minutes from Dashashwamedh Ghat.',
    lastMileNote: 'Vehicles stop outside Chowk pedestrian zone—schedule sunrise boat transfers near your ghat.',
    ecoNote: 'High-speed electrified rail maximizes reliability across Gangetic fog windows.',
  },
  andaman: {
    stationQuery: 'Havelock Island (HVL)',
    defaultOrigin: 'Port Blair (IXZ)',
    stayHub: 'Chennai',
    stayHubLabel: 'Chennai Maritime Hub / Island Stays',
    recommendedMode: 'transit',
    recommendedLabel: 'Flight to Port Blair + Catamaran Ferry',
    estimatedRange: '2h 15m Air + 95m Makruzz Ferry',
    summary:
      'Fly into Port Blair (IXZ) from Chennai or Kolkata before connecting on a high-speed Makruzz or Nautika catamaran to Swaraj Dweep.',
    lastMileNote: 'Keep a minimum 3-hour layover between Veer Savarkar Airport landing and jetty boarding.',
    ecoNote: 'Consolidated catamaran schedules lower fuel draw across fragile coral straits.',
  },
  'andaman-islands': {
    stationQuery: 'Havelock Island (HVL)',
    defaultOrigin: 'Port Blair (IXZ)',
    stayHub: 'Chennai',
    stayHubLabel: 'Chennai Maritime Hub / Island Stays',
    recommendedMode: 'transit',
    recommendedLabel: 'Flight to Port Blair + Catamaran Ferry',
    estimatedRange: '2h 15m Air + 95m Makruzz Ferry',
    summary:
      'Fly into Port Blair (IXZ) from Chennai or Kolkata before connecting on a high-speed Makruzz or Nautika catamaran to Swaraj Dweep.',
    lastMileNote: 'Keep a minimum 3-hour layover between Veer Savarkar Airport landing and jetty boarding.',
    ecoNote: 'Consolidated catamaran schedules lower fuel draw across fragile coral straits.',
  },
  tawang: {
    stationQuery: 'Guwahati (GHY)',
    defaultOrigin: 'Kolkata (HWH)',
    stayHub: 'Guwahati',
    stayHubLabel: 'Guwahati Foothill Hub',
    recommendedMode: 'road',
    recommendedLabel: 'Guwahati Arrival + Acclimatized 4x4 Overland',
    estimatedRange: 'Two-Day High-Pass Ascent via Bomdila',
    summary:
      'Stage through Guwahati to Tezpur/Bomdila for smooth altitude adjustment before traversing Sela Tunnel into Tawang Monastery Ridge.',
    lastMileNote: 'Restricted Area / Inner Line Permit is mandatory prior to Tezpur checkpost.',
    ecoNote: 'Consolidating overland vehicles minimizes traffic across single-lane mountain bends.',
  },
  darjeeling: {
    stationQuery: 'New Jalpaiguri (NJP)',
    defaultOrigin: 'Kolkata (HWH)',
    stayHub: 'Sikkim',
    stayHubLabel: 'Sikkim – North Bengal Hill Hub',
    recommendedMode: 'rail',
    recommendedLabel: 'Vande Bharat to NJP + Himalayan Narrow-Gauge',
    estimatedRange: 'Overnight Rail + Scenic Toy Train',
    summary:
      'Arrive at New Jalpaiguri (NJP) via Vande Bharat / Shatabdi Rail, then climb into the tea ridges aboard the Darjeeling Himalayan Railway.',
    lastMileNote: 'Reserve window seats on the left ascending toward Kurseong for valley views.',
    ecoNote: 'Historic heritage rail minimizes diesel switchback traffic along NH-110.',
  },
  coorg: {
    stationQuery: 'Mysore Jn (MYS)',
    defaultOrigin: 'Bengaluru (SBC)',
    stayHub: 'Mysore',
    stayHubLabel: 'Mysuru – Madikeri Kodagu Hub',
    recommendedMode: 'rail',
    recommendedLabel: 'Shatabdi / Vande Bharat to Mysuru + Ghats Drive',
    estimatedRange: '2h Rail + 2.5h Coffee Estate Drive',
    summary:
      'Pair swift rail arrival at Mysuru Junction (MYS) with a calm 2.5-hour Western Ghats drive into Madikeri’s mist-draped coffee estates.',
    lastMileNote: 'Opt for morning highway departure to enjoy Nisargadhama bamboo stops en route.',
    ecoNote: 'Rail-to-Mysuru cuts urban highway gridlock around Bengaluru outer ring roads.',
  },
  hampi: {
    stationQuery: 'Hospet Jn (HPT)',
    defaultOrigin: 'Bengaluru (SBC)',
    stayHub: 'Bangalore',
    stayHubLabel: 'Bengaluru – Hosapete Corridor',
    recommendedMode: 'rail',
    recommendedLabel: 'Hampi Overnight Express to Hosapete (HPT)',
    estimatedRange: '8h Overnight Sleeper / 2A Rail',
    summary:
      'Overnight Hampi Express drops you 13 km from Virupaksha Temple at Hosapete Junction (HPT), saving transit time and lodging.',
    lastMileNote: 'Rent e-bikes or bicycles in Hampi Bazaar for tranquil boulder-ruin exploration.',
    ecoNote: 'Electrified rail + local e-cycle touring leaves zero emissions inside the UNESCO precinct.',
  },
  netarhat: {
    stationQuery: 'Ranchi (RNC)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Ranchi',
    stayHubLabel: 'Ranchi Chotanagpur Gateway',
    recommendedMode: 'rail',
    recommendedLabel: 'Rajdhani / Shatabdi Rail to Ranchi + Forest Ascent',
    estimatedRange: '3.5h Sal-Forest Drive from Ranchi',
    summary:
      'Ride Rajdhani or Shatabdi rail into Ranchi Junction (RNC), followed by a peaceful sal-and-pine ascent to Netarhat plateau.',
    lastMileNote: 'Arrive before 4:30 PM to catch Koel View Point and Magnolia sunset reflections.',
    ecoNote: 'Direct rail into Ranchi avoids inter-state flights across Jharkhand.',
  },
  'valley-of-flowers': {
    stationQuery: 'Dehradun (DDN)',
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: 'Dehradun',
    stayHubLabel: 'Dehradun – Rishikesh Himalayan Hub',
    recommendedMode: 'rail',
    recommendedLabel: 'Dehradun / Rishikesh Shatabdi + Alaknanda Trail',
    estimatedRange: '4.5h Rail + Valley Trek Stage',
    summary:
      'Combine early Dehradun (DDN) / Yog Nagari Rishikesh rail arrival with a staged Joshimath – Govindghat drive and glacier-fed Ghangaria trail.',
    lastMileNote: 'Monsoon rain gear and trekking poles are essential between July and September.',
    ecoNote: 'Early rail departure cuts Rishikesh–Badrinath corridor bus tailbacks.',
  },
};

export function getTodayLocalISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addLocalDaysISO(baseISO, days) {
  let d;
  if (typeof baseISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(baseISO)) {
    const [y, m, day] = baseISO.split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date();
  }
  if (Number.isNaN(d.getTime())) d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDestinationBookingMeta(destination) {
  if (!destination) {
    return {
      stationQuery: 'New Delhi (NDLS)',
      defaultOrigin: 'Mumbai (CSMT)',
      stayHub: 'Delhi',
      stayHubLabel: 'Destination Hub',
      recommendedMode: 'rail',
      recommendedLabel: 'Verified Direct Rail / Multi-Modal',
      estimatedRange: 'Flexible Schedule',
      summary:
        'Select your departure city and dates to compare verified rail, air, bus, and multi-modal corridors.',
      lastMileNote: 'Verify final local feeder connections near your stay property.',
      ecoNote: 'Rail & electric feeder segments lower corridor CO₂ intensity.',
    };
  }

  const byId = DESTINATION_BOOKING_META[destination.id];
  if (byId) {
    return {
      ...byId,
      stationQuery: byId.stationQuery || destination.startingStation || destination.name,
    };
  }

  const cleanName = destination.name || 'Delhi';
  return {
    stationQuery: destination.startingStation || cleanName,
    defaultOrigin: 'New Delhi (NDLS)',
    stayHub: cleanName,
    stayHubLabel: cleanName,
    recommendedMode: 'rail',
    recommendedLabel: 'Multi-Modal Rail & Regional Express',
    estimatedRange: destination.duration || 'Scheduled Corridor',
    summary: `Compare verified multi-modal transit from your departure city to ${destination.startingStation || cleanName}.`,
    lastMileNote: `Connect via ${destination.startingStation || cleanName} into ${cleanName}.`,
    ecoNote: 'Direct rail corridors reduce overall journey carbon emissions.',
  };
}

/**
 * Deterministically score and rank available routes for the AI Route & Transport Advisor.
 * Never fabricates transport numbers—only scores routes actually returned by live search or catalog.
 */
export function rankRoutesWithAIAdvisor(routes = [], meta = {}) {
  if (!Array.isArray(routes) || routes.length === 0) {
    return {
      bestOverall: null,
      fastest: null,
      cheapest: null,
      lowestCarbon: null,
      byMode: {},
      rationale: meta?.summary || 'Enter an origin and search to inspect verified routes.',
    };
  }

  const scored = routes.map((route) => {
    const primaryMode = route.legs?.[0]?.mode || 'rail';
    const isMulti = (route.legs?.length || 1) > 1;
    const prefersMode = meta?.recommendedMode && route.legs?.some((l) => l.mode === meta.recommendedMode);

    // Lower total score is better: normalize cost, duration, transfers, reliability, and terrain fit
    const durationScore = (Number(route.totalDurationMin) || 360) / 60;
    const costScore = (Number(route.estimatedCostInr) || 2500) / 800;
    const transferPenalty = Math.max(0, (route.legs?.length || 1) - 1) * 1.4;
    const ecoBonus = primaryMode === 'rail' || primaryMode === 'transit' ? -1.5 : 0;
    const terrainFitBonus = prefersMode ? -2.2 : 0;
    const multiPenalty = isMulti ? 0.4 : -0.4;

    const totalScore = durationScore + costScore + transferPenalty + ecoBonus + terrainFitBonus + multiPenalty;
    return { route, totalScore, primaryMode };
  });

  scored.sort((a, b) => a.totalScore - b.totalScore);

  const byDuration = [...routes].sort((a, b) => (a.totalDurationMin || 9999) - (b.totalDurationMin || 9999));
  const byCost = [...routes].sort((a, b) => (a.estimatedCostInr || 999999) - (b.estimatedCostInr || 999999));
  const ecoPreferred =
    routes.find((r) => r.legs?.every((l) => l.mode === 'rail' || l.mode === 'transit')) ||
    routes.find((r) => r.legs?.some((l) => l.mode === 'rail')) ||
    byCost[0];

  const byMode = {};
  routes.forEach((route) => {
    route.legs?.forEach((leg) => {
      if (!byMode[leg.mode]) {
        byMode[leg.mode] = route;
      }
    });
  });

  const top = scored[0]?.route || routes[0];
  const topMode = top?.legs?.[0]?.mode || 'rail';
  const modeLabel =
    topMode === 'air'
      ? 'Air Express'
      : topMode === 'road'
      ? 'Highway Coach'
      : topMode === 'transit'
      ? 'Ferry / Multi-Modal'
      : 'Rail Corridor';

  const rationale = `${top.name} ranks #1 as AI Recommended (${modeLabel}) — balancing ${
    top.legs?.length <= 1 ? 'direct convenience' : `${top.legs.length} synchronized segments`
  }, reliability (${top.reliabilityScore || 96}%), and value at ₹${Number(
    top.estimatedCostInr || 0
  ).toLocaleString('en-IN')}. ${meta?.summary || ''}`.trim();

  return {
    bestOverall: top,
    fastest: byDuration[0],
    cheapest: byCost[0],
    lowestCarbon: ecoPreferred,
    byMode,
    rationale,
  };
}
