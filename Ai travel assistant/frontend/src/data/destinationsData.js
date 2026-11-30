/**
 * Clean, structured destination collection for TravelIQ.
 * Editorial content separate from verified transit engine data.
 */

export const destinationCategories = [
  'All Escapes',
  'Mountain Escapes',
  'Coastal Retreats',
  'Forest Adventures',
  'Cultural Journeys',
  'Hidden Getaways',
];

export const featuredDestination = {
  id: 'yosemite',
  name: 'Yosemite Valley',
  country: 'United States',
  location: 'Yosemite National Park, California, USA',
  category: 'Mountain Escapes',
  title: 'Where wilderness meets wonder.',
  description: 'Experience dramatic granite cliffs, ancient forests and breathtaking mountain landscapes.',
  image: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90',
  slug: '/destinations/yosemite',
  elevation: '1,220m – 2,470m',
  highlights: ['El Capitan & Half Dome', 'Mariposa Grove Redwoods', 'Glacier Point Panorama'],
};

export const destinationsCollection = [
  {
    id: 'swiss-alps',
    name: 'Swiss Alps',
    country: 'Switzerland',
    region: 'Valais & Bernese Oberland',
    categories: ['Mountain Escapes', 'Hidden Getaways'],
    editorialTag: 'Alpine Glacial Sanctuary',
    description: 'Dramatic glacial peaks, panoramic cogwheel railways, and pristine alpine valleys nestled under the iconic Matterhorn.',
    image: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/swiss-alps',
    gridSpan: 'large', // Asymmetric grid sizing
  },
  {
    id: 'bali',
    name: 'Bali',
    country: 'Indonesia',
    region: 'Ubud & Indian Ocean Coast',
    categories: ['Coastal Retreats', 'Forest Adventures'],
    editorialTag: 'Tropical Rainforest Sanctuary',
    description: 'Emerald terraced rice paddies, sacred volcanic peaks, lush jungle gorges, and secluded Indian Ocean coastlines.',
    image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/bali',
    gridSpan: 'medium',
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    region: 'Kansai Ancient Capital',
    categories: ['Cultural Journeys', 'Hidden Getaways'],
    editorialTag: 'Timeless Shinto Heritage',
    description: 'Centuries-old wooden shrines, towering Arashiyama bamboo corridors, and contemplative Zen rock gardens steeped in heritage.',
    image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/kyoto',
    gridSpan: 'medium',
  },
  {
    id: 'banff',
    name: 'Banff National Park',
    country: 'Canada',
    region: 'Alberta Canadian Rockies',
    categories: ['Mountain Escapes', 'Forest Adventures'],
    editorialTag: 'Glacial Wilderness',
    description: 'Vibrant turquoise glacial lakes, towering limestone Rockies peaks, and untamed pine wilderness along the Icefields Parkway.',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/banff',
    gridSpan: 'small',
  },
  {
    id: 'ladakh',
    name: 'Ladakh',
    country: 'India',
    region: 'Trans-Himalayan Plateau',
    categories: ['Mountain Escapes', 'Hidden Getaways', 'Cultural Journeys'],
    editorialTag: 'High-Altitude Plateau',
    description: 'High-altitude cold deserts, cliffside Buddhist monasteries, and crystal-clear Himalayan skies above Pangong Tso.',
    image: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/ladakh',
    gridSpan: 'small',
  },
  {
    id: 'amalfi-coast',
    name: 'Amalfi Coast',
    country: 'Italy',
    region: 'Campania, Tyrrhenian Sea',
    categories: ['Coastal Retreats', 'Hidden Getaways'],
    editorialTag: 'Cliffside Mediterranean',
    description: 'Pastel cliffside villages tumbling toward the sea, fragrant lemon grove terraces, and sparkling Mediterranean coastal roads.',
    image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/amalfi-coast',
    gridSpan: 'small',
  },
];
