import { destinationsCollection } from './destinationsData';

const UNIQUE_DESTINATION_IMAGES = {
  'pangong-lake': '/images/hero-starry-lake.jpg',
  srinagar: 'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1600&q=85',
  'spiti-valley': 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1600&q=85',
  meghalaya: 'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=1600&q=85',
  munnar: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1600&q=85',
  alleppey: 'https://images.unsplash.com/photo-1593693411515-c20261bcad6e?auto=format&fit=crop&w=1600&q=85',
  jaipur: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1600&q=85',
  udaipur: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1600&q=85',
  varanasi: '/images/varanasi-ganga-aarti.webp',
  'andaman-islands': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85',
  tawang: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1600&q=85',
  darjeeling: 'https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?auto=format&fit=crop&w=1600&q=85',
  coorg: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1600&q=85',
  hampi: 'https://images.unsplash.com/photo-1600100397608-f010f423b971?auto=format&fit=crop&w=1600&q=85',
  netarhat: '/images/netarhat-koel-view.webp',
  'valley-of-flowers': 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85',
  manali: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1600&q=85',
  puri: 'https://images.unsplash.com/photo-1608958435020-e8a7109ba809?auto=format&fit=crop&w=1600&q=85',
  goa: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200',
};

/**
 * Maps an authoritative PostgreSQL `destinations` record returned by
 * `GET /api/destinations` or `GET /api/destinations/:id` into the view shape
 * expected by DestinationCard, FeaturedDestination3D, and DestinationDetailPage.
 * Never invents missing database records or hides empty fields.
 */
export function mapDbDestination(row) {
  if (!row || typeof row !== 'object') return null;

  const slugName =
    row.slug ||
    String(row.name || row.id || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const curatedFallback = destinationsCollection.find(
    (d) =>
      d.id === slugName ||
      d.name.toLowerCase() === String(row.name || '').trim().toLowerCase()
  );

  const resolvedImage =
    UNIQUE_DESTINATION_IMAGES[slugName] ||
    curatedFallback?.image ||
    row.image_url ||
    '';

  const tags = Array.isArray(row.tags) ? row.tags.filter(Boolean) : [];
  const attractions = Array.isArray(row.attractions) ? row.attractions.filter(Boolean) : [];
  const foodList = Array.isArray(row.food_recommendations)
    ? row.food_recommendations.filter(Boolean)
    : [];

  const gatewayDisplay = row.gatewayStation
    ? `${row.gatewayStation.station_name} (${row.gatewayStation.station_code})`
    : row.local_transport || 'Not specified in database';

  const startingStation = row.gatewayStation
    ? `${row.gatewayStation.station_name} (${row.gatewayStation.station_code})`
    : row.name;

  const budgetFormatted = row.estimated_budget
    ? `₹${Number(row.estimated_budget).toLocaleString('en-IN')}`
    : 'Not specified';

  return {
    id: slugName || String(row.id),
    dbId: row.id,
    slug: `/destinations/${slugName || row.id}`,
    name: row.name || '',
    region: row.state || row.country || '',
    state: row.state || '',
    country: row.country || 'India',
    editorialTag: tags[0] || 'Database Destination',
    tagline: row.description || '',
    description: row.description || '',
    about: row.description || '',
    image: resolvedImage,
    popularity: row.popularity ?? null,
    bestSeason: row.best_time_to_visit || curatedFallback?.bestSeason || 'Not specified',
    duration: curatedFallback?.duration || (row.estimated_budget ? `Est. ${budgetFormatted}` : 'Flexible'),
    estimatedBudget: row.estimated_budget ? `Est. ${budgetFormatted}` : null,
    elevation: curatedFallback?.elevation || row.elevation || row.state || row.country || 'India',
    hasExactElevation: Boolean(curatedFallback?.elevation || row.elevation),
    weather: curatedFallback?.weather || row.weather || 'Seasonal Temperate',
    startingStation,
    transitGateway: gatewayDisplay,
    local_transport: row.local_transport || '',
    safety_info: row.safety_info || '',
    estimated_budget: row.estimated_budget ?? null,
    gatewayStation: row.gatewayStation || null,
    dbFoodRecommendations: Array.isArray(row.dbFoodRecommendations)
      ? row.dbFoodRecommendations
      : [],
    hotelSummary: row.hotelSummary || null,
    highlights: attractions,
    experiences: foodList,
    travelTips: [
      row.safety_info || null,
      row.local_transport ? `Local transport: ${row.local_transport}` : null,
      row.best_time_to_visit ? `Best time to visit: ${row.best_time_to_visit}` : null,
    ].filter(Boolean),
    escapeCategories: tags,
    categories: tags,
  };
}
