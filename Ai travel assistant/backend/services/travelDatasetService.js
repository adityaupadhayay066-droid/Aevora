'use strict';

const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const csv = require('csv-parser');

const DEFAULT_DATA_DIR = path.resolve(__dirname, '../data');

const OPTIONAL_SPLIT_FILES = [
  'cities.csv',
  'destinations.csv',
  'transport_routes.csv',
  'transport_legs.csv',
  'transport_services.csv',
  'route_stopovers.csv',
  'hotels.csv',
  'hotel_price_references.csv',
  'activities.csv',
  'travel_sources.csv',
  'route_destination_relationships.csv',
  'data_quality_report.csv',
];

const UNIFIED_REQUIRED_COLUMNS = [
  'record_id',
  'record_type',
  'name',
  'category_or_type',
  'destination_id',
  'destination_name',
  'city_id',
  'city_name',
  'state',
  'country',
  'price_min_inr',
  'price_max_inr',
  'currency',
  'price_unit_or_room',
  'price_display',
  'price_type_or_basis',
  'duration_or_hours',
  'best_months',
  'route_path',
  'route_legs_count',
  'stopover_city',
  'source_id',
  'source_or_research_date',
  'verification_status',
  'data_reliability_tier',
];

const COMBINED_ROUTE_REQUIRED_COLUMNS = [
  'origin_state',
  'origin_city',
  'destination',
  'route_id',
  'route_name',
  'leg_no',
  'from',
  'to',
  'mode',
  'class_or_type',
  'price_min_inr',
  'price_max_inr',
  'price_unit',
  'duration_hours',
  'source',
];

const SENTINEL_VALUES = new Set([
  '',
  'not available',
  'not applicable',
  'not mapped',
  'n/a',
  'na',
  'none',
  'null',
  'unknown',
]);

const CITY_ALIASES = {
  'new delhi': 'delhi',
  'old delhi': 'delhi',
  'delhi ncr': 'delhi',
  ndls: 'delhi',
  del: 'delhi',
  dli: 'delhi',
  nzm: 'delhi',
  anvt: 'delhi',
  bombay: 'mumbai',
  bom: 'mumbai',
  csmt: 'mumbai',
  bct: 'mumbai',
  bangalore: 'bengaluru',
  sbc: 'bengaluru',
  blr: 'bengaluru',
  calcutta: 'kolkata',
  ccu: 'kolkata',
  hwh: 'kolkata',
  howrah: 'kolkata',
  madras: 'chennai',
  maa: 'chennai',
  mas: 'chennai',
  bhuntar: 'bhuntar (kullu)',
  kullu: 'bhuntar (kullu)',
  kuu: 'bhuntar (kullu)',
  siliguri: 'siliguri (njp)',
  njp: 'siliguri (njp)',
  'new jalpaiguri': 'siliguri (njp)',
  ixb: 'siliguri (njp)',
  rnc: 'ranchi',
  ixr: 'ranchi',
  pnbe: 'patna',
  pat: 'patna',
  bbs: 'bhubaneswar',
  bbi: 'bhubaneswar',
  cdg: 'chandigarh',
  ixc: 'chandigarh',
  dhr: 'darjeeling',
  djj: 'darjeeling',
  puri: 'puri',
  goa: 'goa',
  goi: 'goa',
  jaipur: 'jaipur',
  jai: 'jaipur',
  jp: 'jaipur',
  leh: 'leh ladakh',
  ladakh: 'leh ladakh',
  ixl: 'leh ladakh',
  andaman: 'andaman',
  'port blair': 'andaman',
  ixz: 'andaman',
  bodhgaya: 'bodh gaya',
  gaya: 'bodh gaya',
  mnli: 'manali',
  sml: 'shimla',
  shillong: 'shillong',
  guwahati: 'guwahati',
  gau: 'guwahati',
  hyderabad: 'hyderabad',
  hyd: 'hyderabad',
};

const STATE_ALIASES = {
  jharkhand: ['Ranchi', 'Netarhat', 'Betla'],
  odisha: ['Bhubaneswar', 'Puri', 'Konark', 'Gopalpur'],
  orissa: ['Bhubaneswar', 'Puri', 'Konark', 'Gopalpur'],
  'west bengal': ['Kolkata', 'Siliguri (NJP)', 'Darjeeling', 'Digha', 'Kurseong', 'Sajnekhali'],
  bihar: ['Patna', 'Bodh Gaya', 'Rajgir', 'Nalanda'],
  'himachal pradesh': ['Manali', 'Kasol', 'Bhuntar (Kullu)', 'Shimla'],
  hp: ['Manali', 'Kasol', 'Bhuntar (Kullu)', 'Shimla'],
  delhi: ['Delhi'],
  chandigarh: ['Chandigarh'],
  uttarakhand: ['Rishikesh'],
  rajasthan: ['Jaipur'],
  goa: ['Goa'],
  karnataka: ['Gokarna', 'Bengaluru'],
  ladakh: ['Leh Ladakh'],
  kerala: ['Munnar'],
  'andaman and nicobar islands': ['Andaman'],
  maharashtra: ['Mumbai', 'Pune'],
  telangana: ['Hyderabad'],
  assam: ['Guwahati'],
  meghalaya: ['Shillong'],
};

const CITY_STATIC_META = {
  ranchi: { city_id: 'CIT001', city_name: 'Ranchi', state: 'Jharkhand', airport_code: 'IXR', railway_station_code: 'RNC', lat: 23.3441, lng: 85.3096 },
  delhi: { city_id: 'CIT002', city_name: 'Delhi', state: 'Delhi', airport_code: 'DEL', railway_station_code: 'NDLS', lat: 28.6139, lng: 77.2090 },
  chandigarh: { city_id: 'CIT003', city_name: 'Chandigarh', state: 'Chandigarh', airport_code: 'IXC', railway_station_code: 'CDG', lat: 30.7333, lng: 76.7794 },
  'bhuntar (kullu)': { city_id: 'CIT004', city_name: 'Bhuntar (Kullu)', state: 'Himachal Pradesh', airport_code: 'KUU', railway_station_code: null, lat: 31.8812, lng: 77.1520 },
  manali: { city_id: 'CIT005', city_name: 'Manali', state: 'Himachal Pradesh', airport_code: null, railway_station_code: null, lat: 32.2432, lng: 77.1892 },
  bhubaneswar: { city_id: 'CIT006', city_name: 'Bhubaneswar', state: 'Odisha', airport_code: 'BBI', railway_station_code: 'BBS', lat: 20.2961, lng: 85.8245 },
  puri: { city_id: 'CIT007', city_name: 'Puri', state: 'Odisha', airport_code: null, railway_station_code: 'PURI', lat: 19.8135, lng: 85.8312 },
  konark: { city_id: 'CIT008', city_name: 'Konark', state: 'Odisha', airport_code: null, railway_station_code: null, lat: 19.8876, lng: 86.0945 },
  gopalpur: { city_id: 'CIT009', city_name: 'Gopalpur', state: 'Odisha', airport_code: null, railway_station_code: null, lat: 19.2647, lng: 84.8620 },
  kolkata: { city_id: 'CIT010', city_name: 'Kolkata', state: 'West Bengal', airport_code: 'CCU', railway_station_code: 'HWH', lat: 22.5726, lng: 88.3639 },
  'siliguri (njp)': { city_id: 'CIT011', city_name: 'Siliguri (NJP)', state: 'West Bengal', airport_code: 'IXB', railway_station_code: 'NJP', lat: 26.7271, lng: 88.3953 },
  darjeeling: { city_id: 'CIT012', city_name: 'Darjeeling', state: 'West Bengal', airport_code: null, railway_station_code: 'DJ', lat: 27.0410, lng: 88.2663 },
  digha: { city_id: 'CIT013', city_name: 'Digha', state: 'West Bengal', airport_code: null, railway_station_code: 'DGHA', lat: 21.6266, lng: 87.5074 },
  kurseong: { city_id: 'CIT014', city_name: 'Kurseong', state: 'West Bengal', airport_code: null, railway_station_code: 'KGN', lat: 26.8821, lng: 88.2789 },
  sajnekhali: { city_id: 'CIT015', city_name: 'Sajnekhali', state: 'West Bengal', airport_code: null, railway_station_code: null, lat: 22.1243, lng: 88.8286 },
  patna: { city_id: 'CIT016', city_name: 'Patna', state: 'Bihar', airport_code: 'PAT', railway_station_code: 'PNBE', lat: 25.5941, lng: 85.1376 },
  'bodh gaya': { city_id: 'CIT017', city_name: 'Bodh Gaya', state: 'Bihar', airport_code: 'GAY', railway_station_code: 'GAYA', lat: 24.6961, lng: 84.9870 },
  rajgir: { city_id: 'CIT018', city_name: 'Rajgir', state: 'Bihar', airport_code: null, railway_station_code: 'RGD', lat: 25.0285, lng: 85.4216 },
  nalanda: { city_id: 'CIT019', city_name: 'Nalanda', state: 'Bihar', airport_code: null, railway_station_code: 'NLD', lat: 25.1357, lng: 85.4439 },
  netarhat: { city_id: 'CIT020', city_name: 'Netarhat', state: 'Jharkhand', airport_code: null, railway_station_code: null, lat: 23.4710, lng: 84.2704 },
  betla: { city_id: 'CIT021', city_name: 'Betla', state: 'Jharkhand', airport_code: null, railway_station_code: null, lat: 23.8866, lng: 84.1870 },
};

function isSentinel(val) {
  return SENTINEL_VALUES.has(String(val ?? '').trim().toLowerCase());
}

function cleanField(val) {
  const s = String(val ?? '').trim();
  return isSentinel(s) ? null : s;
}

function normalizeCityName(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/,\s*India$/i, '')
    .trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (CITY_ALIASES[lower]) return CITY_ALIASES[lower];
  const parenMatch = lower.match(/\(([a-z0-9]{2,6})\)/);
  if (parenMatch && CITY_ALIASES[parenMatch[1]]) {
    return CITY_ALIASES[parenMatch[1]];
  }
  const stripped = lower
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+(junction|jn\.?|terminal|cantt\.?|airport|bus\s+stand|isbt|railway\s+station|station)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return CITY_ALIASES[stripped] || stripped || lower;
}

function normalizeStateName(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normalizeTransportMode(raw) {
  const lower = String(raw || '').trim().toLowerCase();
  if (['train', 'rail', 'railway'].includes(lower)) return 'Train';
  if (['flight', 'air', 'plane', 'airline'].includes(lower)) return 'Flight';
  if (['bus', 'volvo', 'hrtc'].includes(lower)) return 'Bus';
  if (['cab', 'taxi', 'car', 'road'].includes(lower)) return 'Cab';
  return String(raw || '').trim() || 'Unknown';
}

function parseNumericField(raw) {
  if (isSentinel(raw)) return { present: false, valid: true, value: null };
  const num = Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(num)) return { present: true, valid: false, value: null };
  return { present: true, valid: true, value: num };
}

function parseDurationHours(raw) {
  const str = cleanField(raw);
  if (!str) return { present: false, valid: true, min: null, max: null, openEnded: false };

  const openMatch = str.match(/^(\d+(?:\.\d+)?)\+$/);
  if (openMatch) {
    return { present: true, valid: true, min: parseFloat(openMatch[1]), max: null, openEnded: true };
  }
  const rangeMatch = str.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1]);
    const max = parseFloat(rangeMatch[2]);
    return { present: true, valid: max >= min, min, max, openEnded: false };
  }
  const singleMatch = str.match(/^(\d+(?:\.\d+)?)$/);
  if (singleMatch) {
    const val = parseFloat(singleMatch[1]);
    return { present: true, valid: true, min: val, max: val, openEnded: false };
  }
  return { present: true, valid: false, min: null, max: null, openEnded: false };
}

function parseCsvTextRfc4180(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
    } else {
      if (ch === '"' && field.trim() === '') {
        field = '';
        inQuotes = true;
        i++;
        continue;
      }
      if (ch === ',') {
        row.push(field.trim());
        field = '';
        i++;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field.trim());
        field = '';
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        i++;
        continue;
      }
      field += ch;
      i++;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

function parseCsvFileUtf8(filePath) {
  if (!fs.existsSync(filePath)) {
    return Promise.resolve({ exists: false, headers: [], rows: [], mtimeMs: 0 });
  }
  const stat = fs.statSync(filePath);
  let content = fs.readFileSync(filePath, 'utf8');
  if (content.charCodeAt(0) === 0xfeff) {
    content = content.slice(1);
  }
  if (!content.trim()) {
    return Promise.resolve({ exists: true, headers: [], rows: [], mtimeMs: stat.mtimeMs });
  }

  const matrix = parseCsvTextRfc4180(content);
  if (matrix.length === 0) {
    return Promise.resolve({ exists: true, headers: [], rows: [], mtimeMs: stat.mtimeMs });
  }

  const headers = matrix[0].map((h) => h.trim());
  const rows = matrix.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] !== undefined ? cols[idx] : '';
    });
    return obj;
  });

  return Promise.resolve({ exists: true, headers, rows, mtimeMs: stat.mtimeMs });
}

function parseRoutePath(routePathStr) {
  if (!routePathStr) return { cities: [], segmentIds: [] };
  const segMatch = routePathStr.match(/\(Segments:\s*([^)]+)\)/i);
  const segmentIds = segMatch
    ? segMatch[1].split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  const pathOnly = routePathStr.replace(/\s*\(Segments:[^)]+\)/i, '').trim();
  const cities = pathOnly
    .split(/\s*(?:->|→)\s*/)
    .map((c) => c.trim())
    .filter(Boolean);
  return { cities, segmentIds };
}

function mapVerificationBadge(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'official' || s === 'verified') return 'Verified Reference Information';
  if (s === 'official_undated' || s === 'official_listing' || s === 'listed') return 'Verified Reference Information';
  if (s === 'conflicting' || s === 'outdated' || s === 'news_report') return 'Indicative Estimate';
  return 'Unverified Information';
}

async function loadAndValidateDatasets(dataDir = DEFAULT_DATA_DIR) {
  const unifiedPath = path.join(dataDir, 'aveora_unified_travel_dataset.csv');
  const combinedRoutesPath = path.join(dataDir, 'avoera_travel_data_combined-v2.csv');
  const hotelsCsvPath = path.join(dataDir, 'google_hotel_data_clean_v2.csv');

  const [unifiedRaw, combinedRaw] = await Promise.all([
    parseCsvFileUtf8(unifiedPath),
    parseCsvFileUtf8(combinedRoutesPath),
  ]);

  const missingFiles = [];
  if (!unifiedRaw.exists) missingFiles.push('aveora_unified_travel_dataset.csv');
  if (!combinedRaw.exists) missingFiles.push('avoera_travel_data_combined-v2.csv');
  if (!fs.existsSync(hotelsCsvPath)) missingFiles.push('google_hotel_data_clean_v2.csv');

  const optionalMissingFiles = OPTIONAL_SPLIT_FILES.filter(
    (f) => !fs.existsSync(path.join(dataDir, f))
  );

  const issues = [];
  const seenRecordIds = new Set();
  const destinations = [];
  const transitCities = [];
  const hotelTariffs = [];
  const activities = [];
  const unifiedRoutes = [];
  const sourcesMap = new Map();
  const citiesMap = new Map();

  // Seed known city metadata
  for (const [normKey, meta] of Object.entries(CITY_STATIC_META)) {
    citiesMap.set(normKey, {
      city_id: meta.city_id,
      name: meta.city_name,
      normalized_name: normKey,
      state: meta.state,
      country: 'India',
      airport_code: meta.airport_code,
      railway_station_code: meta.railway_station_code,
      latitude: meta.lat,
      longitude: meta.lng,
      is_transit_hub: false,
      is_destination: false,
    });
  }

  // 1. Validate & ingest unified CSV
  let unifiedValidCount = 0;
  let unifiedInvalidCount = 0;
  let unifiedUnverifiedCount = 0;

  if (unifiedRaw.exists) {
    const missingCols = UNIFIED_REQUIRED_COLUMNS.filter((c) => !unifiedRaw.headers.includes(c));
    if (missingCols.length > 0) {
      issues.push({
        file: 'aveora_unified_travel_dataset.csv',
        row: 0,
        severity: 'error',
        code: 'MISSING_COLUMNS',
        message: `Missing required columns: ${missingCols.join(', ')}`,
      });
    } else if (unifiedRaw.rows.length === 0) {
      issues.push({
        file: 'aveora_unified_travel_dataset.csv',
        row: 0,
        severity: 'warning',
        code: 'EMPTY_DATASET',
        message: 'Unified CSV file contains headers but 0 data rows.',
      });
    } else {
      // First pass: collect destination IDs and city IDs for FK validation
      const knownDestIds = new Set();
      const knownCityIds = new Set(Object.values(CITY_STATIC_META).map((c) => c.city_id));
      for (const r of unifiedRaw.rows) {
        if (String(r.record_type || '').trim() === 'destination' && r.record_id) {
          knownDestIds.add(String(r.record_id).trim());
        }
        if (r.city_id && !isSentinel(r.city_id)) {
          knownCityIds.add(String(r.city_id).trim());
        }
      }

      unifiedRaw.rows.forEach((row, idx) => {
        const rowNum = idx + 2;
        const recordId = String(row.record_id || '').trim();
        const recordType = String(row.record_type || '').trim();
        let rowHasError = false;

        if (!recordId) {
          issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'error', code: 'MISSING_RECORD_ID', message: 'Missing record_id.' });
          rowHasError = true;
        } else if (seenRecordIds.has(recordId)) {
          issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'error', code: 'DUPLICATE_RECORD_ID', message: `Duplicate record_id "${recordId}".` });
          rowHasError = true;
        } else {
          seenRecordIds.add(recordId);
        }

        // Validate numeric prices
        const pMin = parseNumericField(row.price_min_inr);
        const pMax = parseNumericField(row.price_max_inr);
        if (!pMin.valid || !pMax.valid) {
          issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'error', code: 'INVALID_PRICE', message: `Non-numeric price in ${recordId}.` });
          rowHasError = true;
        } else if (pMin.present && pMax.present && (pMin.value < 0 || pMax.value < 0 || pMin.value > pMax.value)) {
          issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'error', code: 'INVALID_PRICE_RANGE', message: `Invalid price range (${pMin.value} - ${pMax.value}) in ${recordId}.` });
          rowHasError = true;
        }

        // Validate optional coordinates if present in row
        if (row.latitude !== undefined || row.longitude !== undefined) {
          const lat = parseNumericField(row.latitude);
          const lng = parseNumericField(row.longitude);
          if ((lat.present && (!lat.valid || lat.value < -90 || lat.value > 90)) ||
              (lng.present && (!lng.valid || lng.value < -180 || lng.value > 180))) {
            issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'error', code: 'INVALID_COORDINATES', message: `Invalid coordinates in ${recordId}.` });
            rowHasError = true;
          }
        }

        // Foreign key checks
        const destId = cleanField(row.destination_id);
        if (destId && !knownDestIds.has(destId)) {
          issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'warning', code: 'INVALID_DESTINATION_FK', message: `Unresolved destination_id "${destId}" in ${recordId}.` });
        }
        const cityId = cleanField(row.city_id);
        if (!cityId && recordType === 'destination') {
          issues.push({ file: 'aveora_unified_travel_dataset.csv', row: rowNum, severity: 'warning', code: 'UNMAPPED_CITY_ID', message: `Destination ${recordId} (${row.name}) has city_id "Not Mapped".` });
        }

        const verificationStatus = String(row.verification_status || 'unverified').trim().toLowerCase();
        if (['unverified', 'conflicting', 'outdated', 'listed'].includes(verificationStatus)) {
          unifiedUnverifiedCount++;
        }

        if (rowHasError) {
          unifiedInvalidCount++;
          return;
        }
        unifiedValidCount++;

        const sourceId = cleanField(row.source_id);
        if (sourceId && !sourcesMap.has(sourceId)) {
          sourcesMap.set(sourceId, {
            source_id: sourceId,
            research_date: cleanField(row.source_or_research_date),
            verification_status: verificationStatus,
            reliability_tier: cleanField(row.data_reliability_tier),
            source_url: null,
          });
        }

        const cityName = cleanField(row.city_name) || cleanField(row.name);
        const cityNorm = normalizeCityName(cityName);
        if (cityNorm) {
          const existing = citiesMap.get(cityNorm) || {
            city_id: cityId || `CIT_${cityNorm.replace(/[^a-z0-9]/g, '_').toUpperCase()}`,
            name: cityName,
            normalized_name: cityNorm,
            state: cleanField(row.state) || 'India',
            country: cleanField(row.country) || 'India',
            airport_code: null,
            railway_station_code: null,
            latitude: null,
            longitude: null,
            is_transit_hub: false,
            is_destination: false,
          };
          if (recordType === 'transit_city') existing.is_transit_hub = true;
          if (recordType === 'destination') existing.is_destination = true;
          if (!existing.state && cleanField(row.state)) existing.state = cleanField(row.state);
          citiesMap.set(cityNorm, existing);
        }

        const baseRecord = {
          record_id: recordId,
          record_type: recordType,
          name: String(row.name || '').trim(),
          category_or_type: cleanField(row.category_or_type),
          destination_id: destId,
          destination_name: cleanField(row.destination_name),
          city_id: cityId,
          city_name: cityName,
          city_normalized: cityNorm,
          state: cleanField(row.state) || 'India',
          state_normalized: normalizeStateName(row.state),
          country: cleanField(row.country) || 'India',
          price_min_inr: pMin.value,
          price_max_inr: pMax.value,
          currency: cleanField(row.currency) || 'INR',
          price_unit_or_room: cleanField(row.price_unit_or_room),
          price_display: cleanField(row.price_display) || 'Not Available',
          price_type_or_basis: cleanField(row.price_type_or_basis),
          duration_or_hours: cleanField(row.duration_or_hours),
          best_months: cleanField(row.best_months),
          route_path: cleanField(row.route_path),
          route_legs_count: Number(row.route_legs_count) || 0,
          stopover_city: cleanField(row.stopover_city),
          source_id: sourceId,
          research_date: cleanField(row.source_or_research_date),
          verification_status: verificationStatus,
          data_reliability_tier: cleanField(row.data_reliability_tier),
          data_status: mapVerificationBadge(verificationStatus),
          ai_grounding_instruction: cleanField(row.ai_grounding_instruction),
          notes: cleanField(row.notes),
          grounded_summary: cleanField(row.grounded_summary),
        };

        if (recordType === 'destination') destinations.push(baseRecord);
        else if (recordType === 'transit_city') transitCities.push(baseRecord);
        else if (recordType === 'hotel_tariff') hotelTariffs.push(baseRecord);
        else if (recordType === 'activity') activities.push(baseRecord);
        else if (recordType === 'transport_route') unifiedRoutes.push(baseRecord);
      });
    }
  }

  // 2. Validate & ingest combined leg-level transport CSV (avoera_travel_data_combined-v2.csv)
  const legRoutesById = new Map();
  let combinedValidCount = 0;
  let combinedInvalidCount = 0;

  if (combinedRaw.exists) {
    const missingCols = COMBINED_ROUTE_REQUIRED_COLUMNS.filter((c) => !combinedRaw.headers.includes(c));
    if (missingCols.length > 0) {
      issues.push({
        file: 'avoera_travel_data_combined-v2.csv',
        row: 0,
        severity: 'error',
        code: 'MISSING_COLUMNS',
        message: `Missing required columns: ${missingCols.join(', ')}`,
      });
    } else {
      combinedRaw.rows.forEach((row, idx) => {
        const rowNum = idx + 2;
        const routeId = String(row.route_id || '').trim();
        const legNo = parseInt(row.leg_no, 10);
        const pMin = parseNumericField(row.price_min_inr);
        const pMax = parseNumericField(row.price_max_inr);
        const dur = parseDurationHours(row.duration_hours);

        if (!routeId || Number.isNaN(legNo) || legNo < 1 || !pMin.valid || !pMax.valid || !dur.valid) {
          combinedInvalidCount++;
          issues.push({
            file: 'avoera_travel_data_combined-v2.csv',
            row: rowNum,
            severity: 'warning',
            code: 'INVALID_LEG_ROW',
            message: `Invalid leg row for route ${routeId || 'unknown'} at row ${rowNum}.`,
          });
          return;
        }
        combinedValidCount++;

        const originCity = String(row.origin_city || '').trim();
        const destCity = String(row.destination || '').trim();
        const fromCity = String(row.from || '').trim();
        const toCity = String(row.to || '').trim();
        const mode = normalizeTransportMode(row.mode);

        if (!legRoutesById.has(routeId)) {
          legRoutesById.set(routeId, {
            route_id: routeId,
            route_name: String(row.route_name || '').trim(),
            origin_state: String(row.origin_state || '').trim(),
            origin_city: originCity,
            origin_normalized: normalizeCityName(originCity),
            destination: destCity,
            destination_normalized: normalizeCityName(destCity),
            legsMap: new Map(),
          });
        }
        const rt = legRoutesById.get(routeId);
        if (!rt.legsMap.has(legNo)) {
          rt.legsMap.set(legNo, {
            leg_no: legNo,
            from: fromCity,
            from_normalized: normalizeCityName(fromCity),
            to: toCity,
            to_normalized: normalizeCityName(toCity),
            duration_hours: String(row.duration_hours || '').trim(),
            duration_min: dur.min,
            duration_max: dur.max,
            options: [],
          });
        }
        rt.legsMap.get(legNo).options.push({
          mode,
          class_or_type: String(row.class_or_type || '').trim(),
          price_min_inr: pMin.value,
          price_max_inr: pMax.value,
          price_unit: String(row.price_unit || 'per person').trim(),
          duration_hours: String(row.duration_hours || '').trim(),
          source_url: String(row.source || '').trim(),
          verification_status: 'unverified_reference',
          data_status: 'Indicative Estimate',
        });
      });
    }
  }

  // Merge unified routes (R1, R3, R5, R6, R7, R8) with leg-level details from combined CSV
  const routes = [];
  const seenUnifiedIds = new Set();

  for (const ur of unifiedRoutes) {
    seenUnifiedIds.add(ur.record_id);
    const parsed = parseRoutePath(ur.route_path);
    const originCity = parsed.cities[0] || '';
    const destCity = ur.destination_name || parsed.cities[parsed.cities.length - 1] || '';
    const detailed = legRoutesById.get(ur.record_id);

    let legs = [];
    if (detailed) {
      legs = Array.from(detailed.legsMap.values()).sort((a, b) => a.leg_no - b.leg_no);
    } else {
      for (let i = 0; i < parsed.cities.length - 1; i++) {
        legs.push({
          leg_no: i + 1,
          from: parsed.cities[i],
          from_normalized: normalizeCityName(parsed.cities[i]),
          to: parsed.cities[i + 1],
          to_normalized: normalizeCityName(parsed.cities[i + 1]),
          duration_hours: null,
          duration_min: null,
          duration_max: null,
          options: [],
        });
      }
    }

    // Verify leg-to-leg continuity
    let continuityValid = legs.length > 0;
    const transferLocations = [];
    for (let i = 0; i < legs.length - 1; i++) {
      if (legs[i].to_normalized !== legs[i + 1].from_normalized) {
        continuityValid = false;
      } else {
        transferLocations.push(legs[i].to);
      }
    }

    // Compute indicative totals only when all legs have pricing/durations
    let hasAllPrices = legs.length > 0 && legs.every((l) => l.options.length > 0);
    let minTotal = hasAllPrices
      ? legs.reduce((acc, l) => acc + Math.min(...l.options.map((o) => o.price_min_inr ?? Infinity)), 0)
      : null;
    let maxTotal = hasAllPrices
      ? legs.reduce((acc, l) => acc + Math.max(...l.options.map((o) => o.price_max_inr ?? 0)), 0)
      : null;
    if (!Number.isFinite(minTotal)) minTotal = null;

    let hasAllDurations = legs.length > 0 && legs.every((l) => l.duration_min !== null);
    let minDurationHrs = hasAllDurations ? legs.reduce((acc, l) => acc + (l.duration_min || 0), 0) : null;
    let maxDurationHrs =
      hasAllDurations && legs.every((l) => l.duration_max !== null)
        ? legs.reduce((acc, l) => acc + (l.duration_max || 0), 0)
        : null;

    const availableModes = Array.from(
      new Set(legs.flatMap((l) => l.options.map((o) => o.mode)))
    );

    routes.push({
      route_id: ur.record_id,
      route_name: ur.name,
      category: ur.category_or_type,
      origin_city: originCity,
      origin_normalized: normalizeCityName(originCity),
      destination_id: ur.destination_id,
      destination_city: destCity,
      destination_normalized: normalizeCityName(destCity),
      state: ur.state,
      route_path: ur.route_path,
      path_cities: parsed.cities,
      transfer_locations: transferLocations,
      stopover_city: ur.stopover_city,
      legs_count: legs.length,
      legs,
      continuity_valid: continuityValid,
      available_modes: availableModes,
      indicative_price_min_inr: minTotal,
      indicative_price_max_inr: maxTotal,
      indicative_duration_min_hours: minDurationHrs,
      indicative_duration_max_hours: maxDurationHrs,
      verification_status: ur.verification_status,
      data_reliability_tier: ur.data_reliability_tier,
      data_status: detailed ? 'Indicative Estimate' : 'Unverified Information',
      is_live_inventory: false,
      is_bookable: false,
      source_id: ur.source_id,
      notes: ur.notes,
      grounded_summary: ur.grounded_summary,
    });
  }

  // Also include any routes in combined CSV not in unified CSV (e.g. R2, R4)
  for (const [rId, detailed] of legRoutesById.entries()) {
    if (seenUnifiedIds.has(rId)) continue;
    const legs = Array.from(detailed.legsMap.values()).sort((a, b) => a.leg_no - b.leg_no);
    let continuityValid = legs.length > 0;
    const transferLocations = [];
    for (let i = 0; i < legs.length - 1; i++) {
      if (legs[i].to_normalized !== legs[i + 1].from_normalized) continuityValid = false;
      else transferLocations.push(legs[i].to);
    }
    const minTotal = legs.reduce((acc, l) => acc + Math.min(...l.options.map((o) => o.price_min_inr ?? Infinity)), 0);
    const maxTotal = legs.reduce((acc, l) => acc + Math.max(...l.options.map((o) => o.price_max_inr ?? 0)), 0);
    routes.push({
      route_id: rId,
      route_name: detailed.route_name,
      category: `${legs.length}-leg_route`,
      origin_city: detailed.origin_city,
      origin_normalized: detailed.origin_normalized,
      destination_id: null,
      destination_city: detailed.destination,
      destination_normalized: detailed.destination_normalized,
      state: detailed.origin_state,
      route_path: legs.map((l) => l.from).concat(legs[legs.length - 1]?.to || '').join(' -> '),
      path_cities: legs.map((l) => l.from).concat(legs[legs.length - 1]?.to || '').filter(Boolean),
      transfer_locations: transferLocations,
      stopover_city: null,
      legs_count: legs.length,
      legs,
      continuity_valid: continuityValid,
      available_modes: Array.from(new Set(legs.flatMap((l) => l.options.map((o) => o.mode)))),
      indicative_price_min_inr: Number.isFinite(minTotal) ? minTotal : null,
      indicative_price_max_inr: Number.isFinite(maxTotal) ? maxTotal : null,
      indicative_duration_min_hours: null,
      indicative_duration_max_hours: null,
      verification_status: 'unverified',
      data_reliability_tier: 'Unverified - Indicative Only',
      data_status: 'Indicative Estimate',
      is_live_inventory: false,
      is_bookable: false,
      source_id: null,
      notes: 'Loaded from avoera_travel_data_combined-v2.csv',
      grounded_summary: null,
    });
  }

  // Group hotel tariffs by property name + city
  const hotelsGroupedMap = new Map();
  for (const h of hotelTariffs) {
    const key = `${h.name.toLowerCase()}::${h.city_normalized}`;
    if (!hotelsGroupedMap.has(key)) {
      hotelsGroupedMap.set(key, {
        hotel_id: h.record_id.split('_')[0],
        name: h.name,
        category_or_type: h.category_or_type,
        destination_id: h.destination_id,
        destination_name: h.destination_name,
        city_id: h.city_id,
        city_name: h.city_name,
        city_normalized: h.city_normalized,
        state: h.state,
        country: h.country,
        verification_status: h.verification_status,
        data_reliability_tier: h.data_reliability_tier,
        data_status: h.data_status,
        source_id: h.source_id,
        research_date: h.research_date,
        is_live_available: false,
        rooms: [],
      });
    }
    const prop = hotelsGroupedMap.get(key);
    prop.rooms.push({
      record_id: h.record_id,
      room_type: h.price_unit_or_room || 'Standard Room',
      price_min_inr: h.price_min_inr,
      price_max_inr: h.price_max_inr,
      price_display: h.price_display,
      price_basis: h.price_type_or_basis,
      verification_status: h.verification_status,
      notes: h.notes,
    });
  }

  const hotels = Array.from(hotelsGroupedMap.values()).map((prop) => {
    const mins = prop.rooms.map((r) => r.price_min_inr).filter((v) => v !== null);
    const maxs = prop.rooms.map((r) => r.price_max_inr).filter((v) => v !== null);
    return {
      ...prop,
      indicative_price_min_inr: mins.length ? Math.min(...mins) : null,
      indicative_price_max_inr: maxs.length ? Math.max(...maxs) : null,
    };
  });

  // Build stopovers from routes that have stopover_city
  const stopovers = [];
  for (const rt of routes) {
    if (!rt.stopover_city) continue;
    const stopNorm = normalizeCityName(rt.stopover_city);
    const stopCityMeta = citiesMap.get(stopNorm) || null;
    stopovers.push({
      parent_route_id: rt.route_id,
      parent_route_name: rt.route_name,
      origin_city: rt.origin_city,
      destination_city: rt.destination_city,
      stopover_city: rt.stopover_city,
      stopover_normalized: stopNorm,
      city_meta: stopCityMeta,
      connecting_legs: rt.legs.filter(
        (l) => l.from_normalized === stopNorm || l.to_normalized === stopNorm
      ),
      hotels: hotels.filter((h) => h.city_normalized === stopNorm),
      activities: activities.filter((a) => a.city_normalized === stopNorm),
      verification_status: rt.verification_status,
      notes: rt.notes,
    });
  }

  const health = {
    loaded_at: new Date().toISOString(),
    data_dir: dataDir,
    files_loaded: [
      ...(unifiedRaw.exists ? ['aveora_unified_travel_dataset.csv'] : []),
      ...(combinedRaw.exists ? ['avoera_travel_data_combined-v2.csv'] : []),
      ...(fs.existsSync(hotelsCsvPath) ? ['google_hotel_data_clean_v2.csv'] : []),
    ],
    missing_primary_files: missingFiles,
    missing_optional_split_files: optionalMissingFiles,
    counts: {
      unified_rows_total: unifiedRaw.rows.length,
      unified_valid: unifiedValidCount,
      unified_invalid: unifiedInvalidCount,
      unified_unverified_or_flagged: unifiedUnverifiedCount,
      combined_leg_rows_valid: combinedValidCount,
      combined_leg_rows_invalid: combinedInvalidCount,
      cities: citiesMap.size,
      destinations: destinations.length,
      transit_cities: transitCities.length,
      routes: routes.length,
      stopovers: stopovers.length,
      hotels_properties: hotels.length,
      hotel_tariffs: hotelTariffs.length,
      activities: activities.length,
      sources: sourcesMap.size,
    },
    issues_count: issues.length,
    issues: issues.slice(0, 100),
  };

  return {
    mtimes: {
      unified: unifiedRaw.mtimeMs,
      combined: combinedRaw.mtimeMs,
    },
    cities: Array.from(citiesMap.values()),
    citiesMap,
    destinations,
    transitCities,
    routes,
    stopovers,
    hotels,
    hotelTariffs,
    activities,
    sources: Array.from(sourcesMap.values()),
    health,
  };
}

let _cache = null;
let _loadingPromise = null;

async function ensureLoaded(force = false) {
  const unifiedPath = path.join(DEFAULT_DATA_DIR, 'aveora_unified_travel_dataset.csv');
  const combinedPath = path.join(DEFAULT_DATA_DIR, 'avoera_travel_data_combined-v2.csv');
  const uMtime = fs.existsSync(unifiedPath) ? fs.statSync(unifiedPath).mtimeMs : 0;
  const cMtime = fs.existsSync(combinedPath) ? fs.statSync(combinedPath).mtimeMs : 0;

  if (!force && _cache && _cache.mtimes.unified === uMtime && _cache.mtimes.combined === cMtime) {
    return _cache;
  }

  if (_loadingPromise) return _loadingPromise;
  _loadingPromise = loadAndValidateDatasets(DEFAULT_DATA_DIR)
    .then((data) => {
      _cache = data;
      return data;
    })
    .finally(() => {
      _loadingPromise = null;
    });

  return _loadingPromise;
}

function resolveSearchTermToCities(term, data) {
  const raw = String(term || '').trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();

  // Check if the query is a state name
  if (STATE_ALIASES[lower]) {
    return STATE_ALIASES[lower].map((c) => normalizeCityName(c));
  }

  const norm = normalizeCityName(raw);
  return norm ? [norm] : [];
}

// ─── Logical Domain Services ───────────────────────────────────────────────

const CityDataService = {
  async list({ q = '' } = {}) {
    const data = await ensureLoaded();
    const clean = String(q || '').trim().toLowerCase();
    if (!clean) return data.cities;
    return data.cities.filter(
      (c) =>
        c.name.toLowerCase().includes(clean) ||
        c.state.toLowerCase().includes(clean) ||
        (c.airport_code && c.airport_code.toLowerCase() === clean) ||
        (c.railway_station_code && c.railway_station_code.toLowerCase() === clean)
    );
  },
  async resolve(term) {
    const data = await ensureLoaded();
    const norms = resolveSearchTermToCities(term, data);
    return norms.map((n) => data.citiesMap.get(n)).filter(Boolean);
  },
};

const DestinationDataService = {
  async list({ q = '', state = '', verification_status = '' } = {}) {
    const data = await ensureLoaded();
    return data.destinations.filter((d) => {
      if (q) {
        const ql = q.toLowerCase();
        if (!d.name.toLowerCase().includes(ql) && !d.state.toLowerCase().includes(ql)) return false;
      }
      if (state && d.state_normalized !== normalizeStateName(state)) return false;
      if (verification_status && d.verification_status !== verification_status.toLowerCase()) return false;
      return true;
    });
  },
  async getByNameOrId(idOrName) {
    const data = await ensureLoaded();
    const raw = String(idOrName || '').trim();
    const norm = normalizeCityName(raw);
    const dest = data.destinations.find(
      (d) =>
        d.record_id.toLowerCase() === raw.toLowerCase() ||
        d.city_normalized === norm ||
        d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === raw.toLowerCase()
    );
    if (!dest) return null;

    const cityMeta = data.citiesMap.get(dest.city_normalized) || null;
    const hotels = data.hotels.filter((h) => h.city_normalized === dest.city_normalized);
    const activities = data.activities.filter((a) => a.city_normalized === dest.city_normalized);
    const routes = data.routes.filter(
      (r) => r.destination_normalized === dest.city_normalized || r.origin_normalized === dest.city_normalized
    );
    const stopovers = data.stopovers.filter(
      (s) =>
        normalizeCityName(s.destination_city) === dest.city_normalized ||
        s.stopover_normalized === dest.city_normalized
    );

    return {
      ...dest,
      coordinates: cityMeta && cityMeta.latitude !== null ? { latitude: cityMeta.latitude, longitude: cityMeta.longitude } : null,
      nearest_gateways: cityMeta
        ? { airport_code: cityMeta.airport_code, railway_station_code: cityMeta.railway_station_code }
        : null,
      hotels,
      activities,
      routes,
      stopovers,
    };
  },
};

const RoutePlanningService = {
  async searchRoutes({ origin, destination, mode = null } = {}) {
    const data = await ensureLoaded();
    const originNorms = resolveSearchTermToCities(origin, data);
    const destNorms = resolveSearchTermToCities(destination, data);
    const cleanMode = mode && mode.toLowerCase() !== 'all' ? normalizeTransportMode(mode) : null;

    if (originNorms.length === 0 || destNorms.length === 0) {
      return { routes: [], directMatch: false, connectingMatch: false };
    }

    const matched = [];
    // 1. Direct or pre-defined multi-leg routes in CSV
    for (const rt of data.routes) {
      // Check full corridor match
      const fullMatch =
        originNorms.includes(rt.origin_normalized) && destNorms.includes(rt.destination_normalized);

      // Also check sub-leg match (e.g., Delhi -> Manali inside R1/R3/R5, or Kolkata -> Siliguri inside R8)
      let subLegs = null;
      if (!fullMatch && rt.legs.length > 0) {
        const startIdx = rt.legs.findIndex((l) => originNorms.includes(l.from_normalized));
        const endIdx = rt.legs.findIndex((l, idx) => idx >= startIdx && destNorms.includes(l.to_normalized));
        if (startIdx !== -1 && endIdx !== -1 && startIdx <= endIdx) {
          subLegs = rt.legs.slice(startIdx, endIdx + 1);
        }
      }

      if (!fullMatch && !subLegs) continue;

      const legsToUse = (subLegs || rt.legs).map((l) => ({
        ...l,
        options: cleanMode
          ? l.options.filter((o) => o.mode === cleanMode)
          : l.options,
      }));

      // If mode filter was specified and this route has leg options, ensure at least one leg matches the mode
      const hasAnyOptions = rt.legs.some((l) => l.options.length > 0);
      if (cleanMode && hasAnyOptions && !legsToUse.some((l) => l.options.length > 0)) {
        continue;
      }

      matched.push({
        ...rt,
        is_sub_corridor: Boolean(subLegs),
        origin_city: subLegs ? subLegs[0].from : rt.origin_city,
        destination_city: subLegs ? subLegs[subLegs.length - 1].to : rt.destination_city,
        legs_count: legsToUse.length,
        legs: legsToUse,
      });
    }

    return {
      routes: matched,
      directMatch: matched.some((r) => r.legs_count === 1),
      connectingMatch: matched.some((r) => r.legs_count > 1),
    };
  },
};

const TransportDataService = {
  search: RoutePlanningService.searchRoutes,
};

const StopoverDataService = {
  async list({ route_id = '', city = '' } = {}) {
    const data = await ensureLoaded();
    return data.stopovers.filter((s) => {
      if (route_id && s.parent_route_id.toLowerCase() !== route_id.toLowerCase()) return false;
      if (city && s.stopover_normalized !== normalizeCityName(city)) return false;
      return true;
    });
  },
};

const HotelDataService = {
  async search({ destination = '', city = '', hotelType = '', maxPrice = null, minPrice = null } = {}) {
    const data = await ensureLoaded();
    const targetNorm = normalizeCityName(destination || city);
    return data.hotels.filter((h) => {
      if (targetNorm && h.city_normalized !== targetNorm && !h.state.toLowerCase().includes(targetNorm)) {
        return false;
      }
      if (hotelType && (!h.category_or_type || !h.category_or_type.toLowerCase().includes(hotelType.toLowerCase()))) {
        return false;
      }
      if (maxPrice !== null && maxPrice !== undefined && h.indicative_price_min_inr !== null) {
        if (h.indicative_price_min_inr > Number(maxPrice)) return false;
      }
      if (minPrice !== null && minPrice !== undefined && h.indicative_price_max_inr !== null) {
        if (h.indicative_price_max_inr < Number(minPrice)) return false;
      }
      return true;
    });
  },
};

const ActivityDataService = {
  async search({ destination = '', city = '', category = '' } = {}) {
    const data = await ensureLoaded();
    const targetNorm = normalizeCityName(destination || city);
    return data.activities.filter((a) => {
      if (targetNorm && a.city_normalized !== targetNorm && !a.state.toLowerCase().includes(targetNorm)) {
        return false;
      }
      if (category && (!a.category_or_type || !a.category_or_type.toLowerCase().includes(category.toLowerCase()))) {
        return false;
      }
      return true;
    });
  },
};

const TravelSourceService = {
  async list() {
    const data = await ensureLoaded();
    return data.sources;
  },
};

const DataValidationService = {
  async getHealth() {
    const data = await ensureLoaded();
    return data.health;
  },
  async forceReload() {
    const data = await ensureLoaded(true);
    return data.health;
  },
  validateDirectory: loadAndValidateDatasets,
};

module.exports = {
  ensureLoaded,
  normalizeCityName,
  normalizeStateName,
  normalizeTransportMode,
  resolveSearchTermToCities,
  CityDataService,
  DestinationDataService,
  TransportDataService,
  RoutePlanningService,
  StopoverDataService,
  HotelDataService,
  ActivityDataService,
  TravelSourceService,
  DataValidationService,
};
