const { Story } = require('../models');

const INITIAL_STORIES = [
  {
    slug: 'beneath-a-quiet-canopy-of-high-altitude-stars',
    title: 'Beneath a Quiet Canopy of High-Altitude Stars',
    short_description:
      'Ascending past granite passes in Ladakh where crystalline glacier lakes hold every constellation until morning light.',
    category: 'Adventure & Nature',
    cover_image:
      'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1400&q=85',
    author: 'Aveora Editorial',
    reading_time: '5 Min Read',
    status: 'published',
    published_at: new Date('2026-11-18T08:00:00Z'),
    content: `At 4,350 meters on the Changthang plateau, the air thins enough that twilight lingers in shades of cobalt before giving way to one of the clearest night skies on Earth.

Reaching Pangong Tso requires patience—at least two unhurried days in Leh to acclimatize before crossing the Chang La pass. Along the way, prayer flags snap across wind-carved ridges and glacial meltwater threads through stone valleys.

Plan your stay near the quieter eastern shoreline where light pollution drops to zero. By midnight, the brackish water turns into a dark mirror for the Milky Way, and at dawn, the first amber rays strike the surrounding peaks long before reaching the valley floor.`,
  },
  {
    slug: 'evening-lamps-along-the-sandstone-ghats-of-varanasi',
    title: 'Evening Lamps Along the Sandstone Ghats of Varanasi',
    short_description:
      'A slow architectural walk from Assi to Dashashwamedh as brass bells, temple incense, and river mist settle over the Ganga.',
    category: 'Cultural Experiences',
    cover_image: '/images/varanasi-ganga-aarti.webp',
    author: 'Meera Nair',
    reading_time: '4 Min Read',
    status: 'published',
    published_at: new Date('2026-11-24T08:00:00Z'),
    content: `To understand Varanasi, begin before sunrise at Assi Ghat when classical ragas echo softly across the river and wooden rowboats push off into pale morning mist.

Walking north along the crescent of eighty-eight ghats reveals centuries of layered sandstone steps, quiet courtyard shrines, and neighborhood tea stalls simmering cardamom chai in earthen kulhads.

By dusk, oil lamps and brass aarti bells illuminate Dashashwamedh Ghat, while narrow galis behind the riverfront open into silk-weaving workshops and historic sweet shops.`,
  },
  {
    slug: 'the-architecture-of-slow-mountain-railways',
    title: 'The Architecture of Slow Mountain Railways',
    short_description:
      'Why crossing stone masonry viaducts and pine-shaded narrow-gauge curves at dawn changes how we measure distance.',
    category: 'Travel Guides',
    cover_image:
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=85',
    author: 'Raghav Menon',
    reading_time: '4 Min Read',
    status: 'published',
    published_at: new Date('2026-12-01T08:00:00Z'),
    content: `India's heritage hill railways—from the Kalka-Shimla narrow-gauge line to the Darjeeling Himalayan loops—were engineered to follow the contours of the mountain rather than cut through it.

Traveling at twenty-five kilometers an hour turns transit into the centerpiece of the journey. Every stone viaduct, timber station platform, and misty cedar bend unfolds at human speed.

Book an early morning departure from the plains railhead, pack a light wool layer for elevation gain, and choose a window seat on the valley side for uninterrupted views.`,
  },
  {
    slug: 'misty-shola-trails-and-tea-ridges-of-munnar',
    title: 'Misty Shola Trails and Tea Ridges of Munnar',
    short_description:
      'Tracing emerald plantation switchbacks, spice markets, and quiet cloud-forest ridgelines in the Western Ghats.',
    category: 'Weekend Getaways',
    cover_image:
      'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1400&q=85',
    author: 'Anjali Krishnan',
    reading_time: '3 Min Read',
    status: 'published',
    published_at: new Date('2026-12-05T08:00:00Z'),
    content: `Just a few hours uphill from Kochi's coastal humidity, the Western Ghats cool into rolling carpets of manicured tea bushes and protected shola grasslands.

A three-day weekend in Munnar works best when you skip midday highway viewpoints in favor of dawn walks along Lockhart Gap and the quiet trails near Kolukkumalai.

Stop at estate tea rooms for single-origin orthodox brews and fresh cardamom, and time your return descent before afternoon valley mist rolls in.`,
  },
  {
    slug: 'hidden-stepwells-and-spice-bazaars-of-rajasthan',
    title: 'Hidden Stepwells and Spice Bazaars of Rajasthan',
    short_description:
      'Beyond the main palace gates: geometric baoris, quiet sandstone havelis, and evening street kitchens in Jaipur and Jodhpur.',
    category: 'Hidden Gems',
    cover_image:
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1400&q=85',
    author: 'Kabir Rathore',
    reading_time: '5 Min Read',
    status: 'published',
    published_at: new Date('2026-12-09T08:00:00Z'),
    content: `While Rajasthan's hilltop forts command the skyline, some of its finest craftsmanship lies below street level in centuries-old stepwells built to harvest monsoon water.

At Panna Meena ka Kund near Amber or Toorji ka Jhalra in Jodhpur, symmetrical stone staircases create cool geometric sanctuaries away from mid-afternoon heat.

Pair a morning stepwell walk with an unhurried loop through old spice and block-print lanes as brass lanterns flicker on.`,
  },
  {
    slug: 'coastal-spices-and-old-quarter-kitchens-of-kochi',
    title: 'Coastal Spices and Old-Quarter Kitchens of Kochi',
    short_description:
      'From freshly caught Malabar pearl-spot fish to flaky appams and heritage filter coffee in Fort Kochi.',
    category: 'Food & Travel',
    cover_image:
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1400&q=85',
    author: 'Devika Pillai',
    reading_time: '4 Min Read',
    status: 'published',
    published_at: new Date('2026-12-12T08:00:00Z'),
    content: `Fort Kochi's culinary rhythm follows the tide and the spice trade. Morning starts with steam rising off hoppers and coconut-rich vegetable stew under rain-washed porticoes.

By late afternoon, fishing nets along the promenade haul in fresh catch that nearby open-air kitchens grill in banana leaves with black pepper, curry leaves, and shallots.

End the evening in Mattancherry's quiet spice warehouses, where ginger, nutmeg, and Malabar pepper still perfume the salt air.`,
  },
];

async function seedStories() {
  try {
    const existingCount = await Story.count();
    if (existingCount > 0) {
      return;
    }
    for (const story of INITIAL_STORIES) {
      await Story.findOrCreate({
        where: { slug: story.slug },
        defaults: story,
      });
    }
    console.log(`✅ Seeded ${INITIAL_STORIES.length} editorial travel stories.`);
  } catch (err) {
    console.warn('⚠️ Story seeder warning (non-fatal):', err.message);
  }
}

module.exports = { seedStories };
