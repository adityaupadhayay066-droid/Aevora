/**
 * Maps an authoritative MySQL `destinations` record returned by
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
    image: row.image_url || '',
    popularity: row.popularity ?? null,
    bestSeason: row.best_time_to_visit || 'Not specified',
    duration: row.estimated_budget ? `Est. ${budgetFormatted}` : 'Flexible',
    elevation: row.state || row.country || 'India',
    weather: row.best_time_to_visit || 'Seasonal',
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
