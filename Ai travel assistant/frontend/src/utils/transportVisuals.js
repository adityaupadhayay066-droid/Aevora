/**
 * Data-driven transport imagery & operator branding helper.
 * Maps strictly from actual backend transport_type, operator_name, and service_name.
 * Never fabricates operators or displays an airline's branding for another carrier.
 */

const VERIFIED_PHOTOS = {
  bus_volvo: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=960&q=80',
  bus_coach: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=960&q=80',
  flight: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=960&q=80',
  train: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=960&q=80',
  cab: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=960&q=80',
};

const OPERATOR_BRANDS = [
  { match: 'indigo', initials: '6E', color: '#38BDF8', label: 'IndiGo' },
  { match: 'air india express', initials: 'IX', color: '#F97316', label: 'Air India Express' },
  { match: 'air india', initials: 'AI', color: '#EF4444', label: 'Air India' },
  { match: 'akasa', initials: 'QP', color: '#FB923C', label: 'Akasa Air' },
  { match: 'spicejet', initials: 'SG', color: '#F43F5E', label: 'SpiceJet' },
  { match: 'alliance air', initials: '9I', color: '#E879F9', label: 'Alliance Air' },
  { match: 'vistara', initials: 'UK', color: '#A78BFA', label: 'Vistara' },
  { match: 'hrtc', initials: 'HR', color: '#91B39A', label: 'HRTC' },
  { match: 'laxmi', initials: 'LH', color: '#C7AD85', label: 'Laxmi Holidays' },
  { match: 'zingbus', initials: 'ZB', color: '#60A5FA', label: 'Zingbus' },
  { match: 'indian railways', initials: 'IR', color: '#C7AD85', label: 'Indian Railways' },
  { match: 'himalayan cab', initials: 'HC', color: '#C7AD85', label: 'Himalayan Cab' },
];

export function resolveOperatorBrand(operatorName = '', transportType = '') {
  const lower = String(operatorName || '').toLowerCase();
  const matched = OPERATOR_BRANDS.find((b) => lower.includes(b.match));
  if (matched) return matched;

  const words = String(operatorName || transportType || 'AV')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : (words[0] || 'AV').slice(0, 2).toUpperCase();

  return {
    initials,
    color: '#C7AD85',
    label: operatorName || transportType || 'Carrier',
  };
}

export function resolveTransportVisual(service) {
  const type = String(service?.transport_type || '').toLowerCase();
  const nameLower = String(service?.service_name || '').toLowerCase();
  const operatorName = service?.operator?.operator_name || '';
  const brand = resolveOperatorBrand(operatorName, type);
  const isMultimodal = Array.isArray(service?.legs) && service.legs.length > 1;

  if (type === 'flight') {
    return {
      mode: 'flight',
      imageUrl: VERIFIED_PHOTOS.flight,
      imageAlt: `${operatorName || 'Airline'} aircraft`,
      categoryLabel: isMultimodal ? 'Flight + Road Transfer' : 'Commercial Flight',
      brand,
    };
  }

  if (type === 'train') {
    return {
      mode: 'train',
      imageUrl: VERIFIED_PHOTOS.train,
      imageAlt: `${operatorName || 'Rail'} train service`,
      categoryLabel: isMultimodal ? 'Train + Road Connection' : 'Express Rail',
      brand,
    };
  }

  if (type === 'cab') {
    return {
      mode: 'cab',
      imageUrl: VERIFIED_PHOTOS.cab,
      imageAlt: `${operatorName || 'Intercity'} private vehicle`,
      categoryLabel: 'Private Charter / Cab',
      brand,
    };
  }

  // Bus category refinement based on actual backend service name
  const isVolvoOrLuxury = /volvo|9600|himsuta|mercedes|scania|luxury/i.test(nameLower);
  const isSleeper = /sleeper/i.test(nameLower);
  const categoryLabel = isVolvoOrLuxury
    ? 'Volvo AC Luxury Coach'
    : isSleeper
    ? 'AC Sleeper Coach'
    : 'Intercity Express Bus';

  return {
    mode: 'bus',
    imageUrl: isVolvoOrLuxury ? VERIFIED_PHOTOS.bus_volvo : VERIFIED_PHOTOS.bus_coach,
    imageAlt: `${operatorName || 'Bus'} ${categoryLabel}`,
    categoryLabel,
    brand,
  };
}
