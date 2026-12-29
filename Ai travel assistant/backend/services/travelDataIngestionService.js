'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const csv = require('csv-parser');
const {
  sequelize,
  TravelDataSource,
  TravelRouteReference,
  TravelRouteLeg,
  TravelTransportOption,
  DatasetImportLog,
  DataValidationIssue,
} = require('../models');

const REQUIRED_COLUMNS = [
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

const CITY_ALIASES = {
  'new delhi': 'delhi',
  'delhi ncr': 'delhi',
  'ncr': 'delhi',
  'bombay': 'mumbai',
  'bangalore': 'bengaluru',
  'calcutta': 'kolkata',
  'madras': 'chennai',
  'bhuntar': 'bhuntar (kullu)',
  'kullu': 'bhuntar (kullu)',
};

const VALID_MODES = ['Train', 'Flight', 'Bus', 'Cab'];
const VALID_PRICE_UNITS = ['per person', 'per vehicle'];

function normalizeCityName(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  const lower = cleaned.toLowerCase();
  return CITY_ALIASES[lower] || lower;
}

function normalizeMode(raw) {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'train' || lower === 'rail' || lower === 'railway') return 'Train';
  if (lower === 'flight' || lower === 'air' || lower === 'plane') return 'Flight';
  if (lower === 'bus' || lower === 'volvo') return 'Bus';
  if (lower === 'cab' || lower === 'taxi' || lower === 'car') return 'Cab';
  return String(raw || '').trim();
}

function parseDurationHours(raw) {
  const str = String(raw || '').trim();
  if (!str) return { valid: false, min: null, max: null, openEnded: false };

  const openMatch = str.match(/^(\d+(?:\.\d+)?)\+$/);
  if (openMatch) {
    return { valid: true, min: parseFloat(openMatch[1]), max: null, openEnded: true };
  }

  const rangeMatch = str.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1]);
    const max = parseFloat(rangeMatch[2]);
    if (max < min) return { valid: false, min, max, openEnded: false };
    return { valid: true, min, max, openEnded: false };
  }

  const singleMatch = str.match(/^(\d+(?:\.\d+)?)$/);
  if (singleMatch) {
    const val = parseFloat(singleMatch[1]);
    return { valid: true, min: val, max: val, openEnded: false };
  }

  return { valid: false, min: null, max: null, openEnded: false };
}

function classifySource(rawUrl) {
  const urlStr = String(rawUrl || '').trim();
  if (!urlStr) {
    return { url: '', domain: 'missing', source_type: 'unknown', reliability_tier: 'low' };
  }
  try {
    const parsed = new URL(urlStr);
    const domain = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (/irctc\.co\.in/.test(domain)) {
      return { url: urlStr, domain, source_type: 'official_provider', reliability_tier: 'high' };
    }
    if (/(prokerala|railzi|indianrail|confirmtkt|ixigo)/.test(domain)) {
      return { url: urlStr, domain, source_type: 'rail_aggregator', reliability_tier: 'medium' };
    }
    if (/(makemytrip|goibibo|skyscanner|cleartrip)/.test(domain)) {
      return { url: urlStr, domain, source_type: 'flight_aggregator', reliability_tier: 'medium' };
    }
    if (/(redbus|hrtc|abhibus)/.test(domain)) {
      return { url: urlStr, domain, source_type: 'bus_operator', reliability_tier: 'medium' };
    }
    if (/(traveltriangle|refuje|suzutravels|beautyofbharat|tripgurugo|travelcoffee)/.test(domain)) {
      return { url: urlStr, domain, source_type: 'travel_blog', reliability_tier: 'low' };
    }
    return { url: urlStr, domain, source_type: 'unknown', reliability_tier: 'low' };
  } catch {
    return { url: urlStr, domain: 'invalid-url', source_type: 'unknown', reliability_tier: 'low' };
  }
}

function parseCsvStream(readable) {
  return new Promise((resolve, reject) => {
    const rows = [];
    let headers = [];
    readable
      .pipe(csv())
      .on('headers', (h) => {
        headers = h.map((col) => String(col || '').trim());
      })
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve({ headers, rows }))
      .on('error', reject);
  });
}

function checkModeMatchesRouteName(routeName, mode, classOrType) {
  const rn = String(routeName || '').toLowerCase();
  const cl = String(classOrType || '').toLowerCase();

  if (rn.includes('train and bus') && (mode === 'Flight' || mode === 'Cab')) {
    return `Route "${routeName}" specifies train and bus, but row uses mode "${mode}" (${classOrType}).`;
  }
  if (rn.includes('ac train') && mode === 'Train' && cl.includes('sleeper')) {
    return `Route "${routeName}" specifies AC train, but row uses non-AC "${classOrType}".`;
  }
  if ((rn.includes('flight and bus') || rn.includes('two flights and bus')) && mode === 'Train') {
    return `Route "${routeName}" specifies flight/bus, but row uses mode "Train" (${classOrType}).`;
  }
  return null;
}

function validateAndAnalyzeCsvRows(rows, headers = REQUIRED_COLUMNS) {
  const issues = [];
  const missingCols = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missingCols.length > 0) {
    issues.push({
      row_number: 0,
      route_id: null,
      leg_no: null,
      issue_code: 'MISSING_COLUMN',
      severity: 'error',
      field_name: missingCols.join(','),
      raw_value: null,
      message: `Missing mandatory CSV columns: ${missingCols.join(', ')}`,
    });
    return { validStructure: false, issues, analyzedRows: [], routeSummaries: [] };
  }

  // First pass: parse rows & collect corridor-mode duration baselines
  const corridorModeDurations = new Map();
  const parsedRows = rows.map((raw, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header
    const originState = String(raw.origin_state || '').trim();
    const originCity = String(raw.origin_city || '').trim();
    const destination = String(raw.destination || '').trim();
    const routeId = String(raw.route_id || '').trim();
    const routeName = String(raw.route_name || '').trim();
    const legNo = parseInt(raw.leg_no, 10);
    const fromCity = String(raw.from || '').trim();
    const toCity = String(raw.to || '').trim();
    const mode = normalizeMode(raw.mode);
    const classOrType = String(raw.class_or_type || '').trim();
    const priceMin = Number(raw.price_min_inr);
    const priceMax = Number(raw.price_max_inr);
    const priceUnit = String(raw.price_unit || '').trim().toLowerCase();
    const durationRaw = String(raw.duration_hours || '').trim();
    const duration = parseDurationHours(durationRaw);
    const sourceMeta = classifySource(raw.source);

    const fromNorm = normalizeCityName(fromCity);
    const toNorm = normalizeCityName(toCity);

    if (duration.valid && !duration.openEnded) {
      const key = `${fromNorm}->${toNorm}|${mode}`;
      if (!corridorModeDurations.has(key)) corridorModeDurations.set(key, []);
      corridorModeDurations.get(key).push({ min: duration.min, max: duration.max, routeId, durationRaw });
    }

    return {
      rowNumber,
      originState,
      originCity,
      originNorm: normalizeCityName(originCity),
      destination,
      destNorm: normalizeCityName(destination),
      routeId,
      routeName,
      legNo,
      fromCity,
      fromNorm,
      toCity,
      toNorm,
      mode,
      classOrType,
      priceMin,
      priceMax,
      priceUnit,
      durationRaw,
      duration,
      sourceMeta,
      rowIssues: [],
    };
  });

  // Second pass: per-row validations + cross-row conflict detection
  for (const r of parsedRows) {
    const addIssue = (issue_code, severity, field_name, raw_value, message) => {
      const issue = {
        row_number: r.rowNumber,
        route_id: r.routeId,
        leg_no: Number.isNaN(r.legNo) ? null : r.legNo,
        issue_code,
        severity,
        field_name,
        raw_value: raw_value !== undefined && raw_value !== null ? String(raw_value).slice(0, 250) : null,
        message,
      };
      issues.push(issue);
      r.rowIssues.push(issue);
    };

    if (!r.originCity || !r.destination || !r.routeId || Number.isNaN(r.legNo) || !r.fromCity || !r.toCity) {
      addIssue('MISSING_FIELD', 'error', 'route_id/leg_no/cities', r.routeId, 'Row has missing mandatory route or city fields.');
    }

    if (!VALID_MODES.includes(r.mode)) {
      addIssue('INVALID_MODE', 'error', 'mode', r.mode, `Unsupported transport mode "${r.mode}".`);
    }

    if (Number.isNaN(r.priceMin) || Number.isNaN(r.priceMax) || r.priceMin < 0 || r.priceMax < r.priceMin) {
      addIssue('PRICE_INVALID', 'error', 'price_min_inr/price_max_inr', `${r.priceMin}-${r.priceMax}`, 'Invalid price range (min < 0 or max < min).');
    }

    if (!VALID_PRICE_UNITS.includes(r.priceUnit)) {
      addIssue('PRICE_UNIT_INVALID', 'warning', 'price_unit', r.priceUnit, `Unexpected price_unit "${r.priceUnit}".`);
    }

    if (!r.duration.valid) {
      addIssue('DURATION_INVALID', 'error', 'duration_hours', r.durationRaw, `Unparseable duration "${r.durationRaw}".`);
    } else if (r.duration.openEnded) {
      addIssue('OPEN_ENDED_DURATION', 'warning', 'duration_hours', r.durationRaw, `Open-ended duration "${r.durationRaw}" lacks upper bound.`);
    }

    // Cross-row duration consistency check for same (from, to, mode)
    const key = `${r.fromNorm}->${r.toNorm}|${r.mode}`;
    const baselineList = corridorModeDurations.get(key) || [];
    if (r.duration.valid && baselineList.length > 0) {
      const typicalMin = Math.min(...baselineList.map((b) => b.min));
      const typicalMax = Math.max(...baselineList.map((b) => b.max));
      if (r.duration.openEnded && r.duration.min < typicalMin * 0.4) {
        addIssue(
          'DURATION_CONFLICT',
          'error',
          'duration_hours',
          r.durationRaw,
          `${r.mode} duration "${r.durationRaw}" on ${r.fromCity}->${r.toCity} conflicts with baseline (${typicalMin}-${typicalMax}h).`
        );
      }
    }

    // Mode-specific duration sanity (e.g. Flight taking 17-28h domestic)
    if (r.mode === 'Flight' && r.duration.valid && r.duration.min >= 10) {
      addIssue(
        'DURATION_OUTLIER',
        'error',
        'duration_hours',
        r.durationRaw,
        `Domestic Flight ${r.fromCity}->${r.toCity} lists "${r.durationRaw}" hours (likely copied from Train duration).`
      );
    }

    // Mode vs route description mismatch
    const modeMismatch = checkModeMatchesRouteName(r.routeName, r.mode, r.classOrType);
    if (modeMismatch) {
      addIssue('MODE_ROUTE_MISMATCH', 'warning', 'mode', r.mode, modeMismatch);
    }

    if (!r.sourceMeta.url || r.sourceMeta.domain === 'invalid-url') {
      addIssue('UNVERIFIED_SOURCE', 'error', 'source', r.sourceMeta.url, 'Missing or invalid source URL.');
    } else if (r.sourceMeta.reliability_tier === 'low') {
      addIssue('UNVERIFIED_SOURCE', 'info', 'source', r.sourceMeta.domain, `Third-party blog/reference source (${r.sourceMeta.domain}); treat as indicative estimate only.`);
    }

    // Classify row verification_status
    const hasError = r.rowIssues.some((i) => i.severity === 'error');
    const hasWarning = r.rowIssues.some((i) => i.severity === 'warning');
    if (hasError) {
      r.verificationStatus = 'conflicting';
    } else if (hasWarning || r.sourceMeta.reliability_tier === 'low') {
      r.verificationStatus = 'unverified_reference';
    } else {
      r.verificationStatus = 'verified';
    }

    r.rowHash = crypto
      .createHash('sha256')
      .update([r.originNorm, r.destNorm, r.routeId, r.legNo, r.fromNorm, r.toNorm, r.mode, r.classOrType, r.priceMin, r.priceMax, r.priceUnit, r.durationRaw].join('|'))
      .digest('hex');
  }

  // Group by route (originNorm|destNorm|routeId) to check continuity & duplicate routes
  const routeGroups = new Map();
  for (const r of parsedRows) {
    const rKey = `${r.originNorm}|${r.destNorm}|${r.routeId}`;
    if (!routeGroups.has(rKey)) {
      routeGroups.set(rKey, {
        key: rKey,
        originState: r.originState,
        originCity: r.originCity,
        originNorm: r.originNorm,
        destination: r.destination,
        destNorm: r.destNorm,
        routeId: r.routeId,
        routeName: r.routeName,
        rows: [],
      });
    }
    routeGroups.get(rKey).rows.push(r);
  }

  const seenSignatures = new Map();
  const routeSummaries = [];

  for (const group of routeGroups.values()) {
    const legsMap = new Map();
    for (const r of group.rows) {
      if (!legsMap.has(r.legNo)) {
        legsMap.set(r.legNo, {
          legNo: r.legNo,
          fromCity: r.fromCity,
          fromNorm: r.fromNorm,
          toCity: r.toCity,
          toNorm: r.toNorm,
          rows: [],
        });
      }
      legsMap.get(r.legNo).rows.push(r);
    }

    const sortedLegs = Array.from(legsMap.values()).sort((a, b) => a.legNo - b.legNo);
    let continuityValid = true;
    for (let i = 0; i < sortedLegs.length; i++) {
      const leg = sortedLegs[i];
      if (i === 0 && leg.fromNorm !== group.originNorm) {
        continuityValid = false;
      }
      if (i > 0 && sortedLegs[i - 1].toNorm !== leg.fromNorm) {
        continuityValid = false;
      }
      if (i === sortedLegs.length - 1 && leg.toNorm !== group.destNorm) {
        continuityValid = false;
      }
    }

    if (!continuityValid) {
      issues.push({
        row_number: group.rows[0]?.rowNumber || 0,
        route_id: group.routeId,
        leg_no: null,
        issue_code: 'CONTINUITY_GAP',
        severity: 'error',
        field_name: 'from/to',
        raw_value: sortedLegs.map((l) => `${l.fromCity}->${l.toCity}`).join(' | '),
        message: `Route ${group.routeId} has a multi-leg continuity gap.`,
      });
    }

    // Canonical signature of legs + options (excluding routeId & routeName) for duplicate route detection
    const canonicalSig = sortedLegs
      .map((l) =>
        `${l.legNo}:${l.fromNorm}->${l.toNorm}[` +
        l.rows
          .map((o) => `${o.mode}|${o.classOrType}|${o.priceMin}-${o.priceMax}|${o.priceUnit}|${o.durationRaw}`)
          .sort()
          .join(',') +
        ']'
      )
      .join(';');

    const dupKey = `${group.originNorm}|${group.destNorm}|${canonicalSig}`;
    let isDuplicateOf = null;
    if (seenSignatures.has(dupKey)) {
      isDuplicateOf = seenSignatures.get(dupKey);
      issues.push({
        row_number: group.rows[0]?.rowNumber || 0,
        route_id: group.routeId,
        leg_no: null,
        issue_code: 'DUPLICATE_ROUTE',
        severity: 'warning',
        field_name: 'route_id',
        raw_value: `${group.routeId} == ${isDuplicateOf}`,
        message: `Route ${group.routeId} ("${group.routeName}") has identical legs, options, prices, and durations to ${isDuplicateOf}.`,
      });
    } else {
      seenSignatures.set(dupKey, group.routeId);
    }

    const hasConflictingRow = group.rows.some((r) => r.verificationStatus === 'conflicting');
    const hasVerifiedRow = group.rows.some((r) => r.verificationStatus === 'verified');
    let routeStatus = 'unverified_reference';
    if (!continuityValid || hasConflictingRow || isDuplicateOf) {
      routeStatus = 'conflicting';
    } else if (hasVerifiedRow && !group.rows.some((r) => r.verificationStatus === 'unverified_reference')) {
      routeStatus = 'verified';
    }

    const verifiedRatio = group.rows.filter((r) => r.verificationStatus === 'verified').length / Math.max(1, group.rows.length);
    const confidenceScore = Number(
      Math.max(0.1, Math.min(0.95, verifiedRatio * (isDuplicateOf ? 0.5 : 1) * (continuityValid ? 1 : 0.4))).toFixed(2)
    );

    routeSummaries.push({
      ...group,
      sortedLegs,
      continuityValid,
      isDuplicateOf,
      verificationStatus: routeStatus,
      confidenceScore,
    });
  }

  return {
    validStructure: true,
    issues,
    analyzedRows: parsedRows,
    routeSummaries,
  };
}

async function ingestTravelCsv({
  csvPath = path.resolve(__dirname, '../data/avoera_travel_data_combined-v2.csv'),
  csvContent = null,
  datasetName = 'avoera_travel_data_combined-v2.csv',
  datasetVersion = 'v2',
  importedBy = null,
} = {}) {
  let rawBuffer;
  if (csvContent) {
    rawBuffer = Buffer.from(csvContent, 'utf8');
  } else {
    if (!fs.existsSync(csvPath)) {
      const err = new Error(`Dataset CSV not found at ${csvPath}`);
      err.statusCode = 404;
      throw err;
    }
    rawBuffer = fs.readFileSync(csvPath);
  }

  const fileHash = crypto.createHash('sha256').update(rawBuffer).digest('hex');
  const { headers, rows } = await parseCsvStream(Readable.from(rawBuffer));
  const analysis = validateAndAnalyzeCsvRows(rows, headers);

  if (!analysis.validStructure) {
    const failedLog = await DatasetImportLog.create({
      dataset_name: datasetName,
      dataset_version: datasetVersion,
      file_hash: fileHash,
      total_rows: rows.length,
      issues_count: analysis.issues.length,
      status: 'failed',
      report_json: { issues: analysis.issues },
      imported_by: importedBy,
    });
    return { success: false, importLog: failedLog, issues: analysis.issues };
  }

  const result = await sequelize.transaction(async (t) => {
    // Clear previous records for this dataset_version so re-ingestion is idempotent
    const existingRoutes = await TravelRouteReference.findAll({
      where: { dataset_version: datasetVersion },
      attributes: ['id'],
      transaction: t,
    });
    const existingIds = existingRoutes.map((r) => r.id);
    if (existingIds.length > 0) {
      await TravelTransportOption.destroy({ where: { travel_route_id: existingIds }, transaction: t });
      await TravelRouteLeg.destroy({ where: { travel_route_id: existingIds }, transaction: t });
      await TravelRouteReference.destroy({ where: { id: existingIds }, transaction: t });
    }

    // Upsert sources
    const sourceMap = new Map();
    for (const r of analysis.analyzedRows) {
      if (!r.sourceMeta.url || sourceMap.has(r.sourceMeta.url)) continue;
      const [src] = await TravelDataSource.findOrCreate({
        where: { source_url: r.sourceMeta.url },
        defaults: {
          source_url: r.sourceMeta.url,
          domain: r.sourceMeta.domain,
          source_type: r.sourceMeta.source_type,
          reliability_tier: r.sourceMeta.reliability_tier,
          last_checked_at: new Date(),
        },
        transaction: t,
      });
      sourceMap.set(r.sourceMeta.url, src.id);
    }

    let verifiedCount = 0;
    let unverifiedCount = 0;
    let conflictingCount = 0;

    for (const summary of analysis.routeSummaries) {
      const routeRec = await TravelRouteReference.create(
        {
          dataset_version: datasetVersion,
          origin_state: summary.originState,
          origin_city: summary.originCity,
          origin_city_normalized: summary.originNorm,
          destination: summary.destination,
          destination_normalized: summary.destNorm,
          route_id: summary.routeId,
          route_name: summary.routeName,
          verification_status: summary.verificationStatus,
          is_duplicate_of: summary.isDuplicateOf,
          continuity_valid: summary.continuityValid,
          confidence_score: summary.confidenceScore,
          last_verified_at: summary.verificationStatus === 'verified' ? new Date() : null,
          imported_at: new Date(),
        },
        { transaction: t }
      );

      for (const leg of summary.sortedLegs) {
        const firstDur = leg.rows[0]?.duration || { min: null, max: null };
        const legRec = await TravelRouteLeg.create(
          {
            travel_route_id: routeRec.id,
            leg_no: leg.legNo,
            from_city: leg.fromCity,
            from_city_normalized: leg.fromNorm,
            to_city: leg.toCity,
            to_city_normalized: leg.toNorm,
            duration_raw: leg.rows[0]?.durationRaw || null,
            duration_min_hours: firstDur.min,
            duration_max_hours: firstDur.max,
            continuity_status: summary.continuityValid ? 'valid' : 'broken',
          },
          { transaction: t }
        );

        for (const opt of leg.rows) {
          if (opt.verificationStatus === 'verified') verifiedCount++;
          else if (opt.verificationStatus === 'conflicting') conflictingCount++;
          else unverifiedCount++;

          await TravelTransportOption.create(
            {
              route_leg_id: legRec.id,
              travel_route_id: routeRec.id,
              mode: opt.mode,
              class_or_type: opt.classOrType,
              price_min_inr: Math.max(0, Math.round(opt.priceMin || 0)),
              price_max_inr: Math.max(0, Math.round(opt.priceMax || 0)),
              price_unit: VALID_PRICE_UNITS.includes(opt.priceUnit) ? opt.priceUnit : 'per person',
              duration_raw: opt.durationRaw,
              duration_min_hours: opt.duration.min,
              duration_max_hours: opt.duration.max,
              source_id: sourceMap.get(opt.sourceMeta.url) || null,
              verification_status: opt.verificationStatus,
              is_reference_only: true,
              row_hash: opt.rowHash,
            },
            { transaction: t }
          );
        }
      }
    }

    const importStatus = analysis.issues.length > 0 ? 'completed_with_warnings' : 'completed';
    const importLog = await DatasetImportLog.create(
      {
        dataset_name: datasetName,
        dataset_version: datasetVersion,
        file_hash: fileHash,
        total_rows: analysis.analyzedRows.length,
        verified_count: verifiedCount,
        unverified_count: unverifiedCount,
        conflicting_count: conflictingCount,
        outdated_count: 0,
        issues_count: analysis.issues.length,
        status: importStatus,
        report_json: {
          routes_imported: analysis.routeSummaries.length,
          duplicate_routes: analysis.routeSummaries.filter((r) => r.isDuplicateOf).map((r) => `${r.routeId}->${r.isDuplicateOf}`),
          issues_by_code: analysis.issues.reduce((acc, i) => {
            acc[i.issue_code] = (acc[i.issue_code] || 0) + 1;
            return acc;
          }, {}),
        },
        imported_by: importedBy,
        imported_at: new Date(),
      },
      { transaction: t }
    );

    if (analysis.issues.length > 0) {
      await DataValidationIssue.bulkCreate(
        analysis.issues.map((issue) => ({ ...issue, import_log_id: importLog.id })),
        { transaction: t }
      );
    }

    return {
      success: true,
      importLog,
      summary: {
        totalRows: analysis.analyzedRows.length,
        routesImported: analysis.routeSummaries.length,
        verifiedCount,
        unverifiedCount,
        conflictingCount,
        issuesCount: analysis.issues.length,
      },
      issues: analysis.issues,
    };
  });

  return result;
}

module.exports = {
  REQUIRED_COLUMNS,
  normalizeCityName,
  normalizeMode,
  parseDurationHours,
  classifySource,
  validateAndAnalyzeCsvRows,
  ingestTravelCsv,
};
