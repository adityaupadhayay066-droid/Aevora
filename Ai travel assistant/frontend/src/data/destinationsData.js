/**
 * Curated Indian Destination Collection for Aveora
 * 16 signature sanctuaries across India (covering Ladakh, Kashmir, Spiti, Meghalaya,
 * Kerala/Munnar/Alleppey, Rajasthan, Varanasi, Andaman, Tawang, Uttarakhand,
 * Darjeeling, Coorg, Hampi & Netarhat) with dual category taxonomy:
 *   - `categories`: Home editorial magazine taxonomy
 *   - `escapeCategories`: /destinations filter taxonomy
 */

export const destinationCategories = [
  'All',
  'Mountains',
  'Beaches',
  'Heritage',
  'Nature & Wildlife',
  'Adventure',
  'Cultural Experiences',
];

export const escapeCategories = [
  'All Escapes',
  'Mountain Escapes',
  'Coastal Retreats',
  'Forest Adventures',
  'Cultural Journeys',
  'Hidden Getaways',
];

export const destinationsCollection = [
  {
    id: 'pangong-lake',
    aliases: ['ladakh'],
    name: 'Pangong Lake',
    country: 'India',
    region: 'Ladakh',
    location: 'Pangong Tso, Changthang Plateau, Ladakh',
    categories: ['Mountains', 'Adventure', 'Nature & Wildlife'],
    escapeCategories: ['Mountain Escapes', 'Hidden Getaways'],
    editorialTag: 'Beyond the Ordinary',
    title: 'Beyond the Ordinary',
    description:
      'Where endless blue waters meet the dramatic silence of the Himalayas.',
    about:
      'Stretching 134 kilometers across the barren Changthang plateau at 4,350 meters, Pangong Tso shifts through luminous shades of cobalt, jade, and twilight slate before mirroring crystal Milky Way skies overhead.',
    image: '/images/hero-starry-lake.jpg',
    slug: '/destinations/pangong-lake',
    elevation: '4,350m • Changthang Plateau',
    weather: '6°C Clear Highland',
    duration: '1h 25m Air + Chang La Pass',
    bestSeason: 'May – September',
    transitGateway: 'New Delhi (DEL) ➔ Leh (IXL) ➔ Chang La Pass (5,360m) to Pangong Tso',
    startingStation: 'Kushok Bakula Rimpochee Airport (IXL)',
    highlights: [
      'Mirror Milky Way Reflections over Brackish Water',
      'Chang La High Mountain Pass Traverse',
      'Thiksey & Hemis Cliffside Monasteries',
    ],
    experiences: [
      'Dawn photography walk along quiet eastern shoreline contours',
      'Acclimatized overland crossing via Tangtse and Chang La ridge',
      'Stargazing beneath Bortle-Class-1 high-altitude skies',
    ],
    travelTips: [
      'Acclimatize at Leh (3,500m) for at least 36–48 hours before ascending to Pangong.',
      'Carry thermal layers—night temperatures dip below freezing even in July.',
      'Obtain your Inner Line Permit online or at Leh prior to departure.',
    ],
    routeStops: [
      { name: 'New Delhi', elevation: '216m', role: 'National Aviation Hub' },
      { name: 'Leh Town', elevation: '3,500m', role: 'Acclimatization Sanctuary' },
      { name: 'Pangong Lake', elevation: '4,350m', role: 'High-Altitude Horizon' },
    ],
  },
  {
    id: 'srinagar',
    aliases: ['kashmir'],
    name: 'Srinagar',
    country: 'India',
    region: 'Jammu & Kashmir',
    location: 'Dal Lake & Gulmarg Basin, Jammu & Kashmir',
    categories: ['Mountains', 'Cultural Experiences', 'Nature & Wildlife'],
    escapeCategories: ['Mountain Escapes', 'Cultural Journeys'],
    editorialTag: 'Alpine Lakes & Cedar Valleys',
    description:
      'Shikara reflections across misty Dal Lake framed by Pir Panjal snow peaks, Mughal garden terraces, and walnut-timber houseboats.',
    about:
      'Anchored by lotus-streaked water channels and chinar-shaded Mughal terraces, Srinagar pairs centuries-old Kashmiri woodwork hospitality with direct access to sub-alpine valleys.',
    image:
      'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1800&q=85',
    slug: '/destinations/srinagar',
    elevation: '1,585m – 3,980m',
    weather: '14°C Crisp Valley Air',
    duration: '~6h Chenab Rail + Valley Corridor',
    bestSeason: 'April – October & December – February',
    transitGateway: 'New Delhi (NDLS) ➔ Katra Vande Bharat ➔ Chenab Rail Arch ➔ Srinagar (SINA)',
    startingStation: 'Srinagar Railway Terminal (SINA)',
    highlights: [
      'Dawn Shikara Passage on Dal & Nigeen Lakes',
      'Chenab Rail Bridge Valley Approach',
      'Shalimar Bagh Terraced Chinar Gardens',
    ],
    experiences: [
      'Early-morning floating flower market traverse on Nigeen Lake',
      'Sunset kahwa tasting from restored cedar houseboats',
      'Day excursion to Gulmarg meadows and Apharwat ridge',
    ],
    travelTips: [
      'Prefer Nigeen Lake anchorage for quieter waters away from peak boat traffic.',
      'Pre-verify Gulmarg Gondola slot availability during spring & winter snow months.',
    ],
    routeStops: [
      { name: 'Jammu / Katra', elevation: '875m', role: 'Vande Bharat Railhead' },
      { name: 'Chenab Arch', elevation: '1,178m', role: 'Alpine Rail Crossing' },
      { name: 'Srinagar', elevation: '1,585m', role: 'Lake Sanctuary' },
    ],
  },
  {
    id: 'spiti-valley',
    name: 'Spiti Valley',
    country: 'India',
    region: 'Himachal Pradesh',
    location: 'Kaza, Key Monastery & Chandratal, Himachal Pradesh',
    categories: ['Mountains', 'Adventure', 'Cultural Experiences'],
    escapeCategories: ['Mountain Escapes', 'Hidden Getaways', 'Cultural Journeys'],
    editorialTag: 'Middle Land Cold Desert',
    description:
      'Stark sculptural gorges, millennium-old mudbrick gompas perched over river bends, and silent Himalayan night horizons.',
    about:
      'Set between Tibet and Ladakh in Himachal’s rain-shadow corridor, Spiti Valley reveals cliff-carved Buddhist monasteries, fossil plateaus above 4,200 meters, and crystal glacial lakes.',
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/spiti-valley',
    elevation: '3,800m – 4,590m',
    weather: '9°C Thin Alpine Air (Sub-zero in Dec)',
    duration: '7–10 Days (Full Circuit) • 2–3 Days Drive One-Way',
    bestSeason: 'May – October (Full Circuit) • Winter via Shimla–Kinnaur',
    transitGateway: 'Delhi → Shimla → Narkanda → Kalpa → Nako → Tabo → Dhankar → Kaza (or seasonal Manali–Atal Tunnel–Batal–Kunzum)',
    startingStation: 'Shimla Ridge Station (SML) / Manali Corridor',
    highlights: [
      'Key Monastery, Chicham Bridge & Dhankar',
      'Langza, Hikkim & Komic High-Altitude Villages',
      'Chandratal Glacial Lake & Pin Valley',
    ],
    experiences: [
      'Shimla–Kinnaur Route: Delhi → Shimla → Narkanda → Rampur → Reckong Peo/Kalpa → Nako → Tabo → Dhankar → Kaza (2–3 days, gradual acclimatization & winter-accessible)',
      'Manali–Kunzum Route (Seasonal): Delhi → Manali → Atal Tunnel/Rohtang → Gramphu → Batal → Chandratal detour → Kunzum Pass → Losar → Kaza',
      '7–10 Day Full Circuit Loop: Ascend via Shimla–Kinnaur, explore Key Monastery, Chicham Bridge, Langza, Hikkim & Komic, and return via Chandratal → Manali → Delhi',
    ],
    travelTips: [
      'Transit: HRTC buses run year-round via Shimla/Reckong Peo (overnight halt) and seasonally on Manali–Kaza (~₹1,200–₹1,750 one-way); nearest airports are Bhuntar (~250 km) and Shimla (~415 km).',
      'Road reality (Manali side): Expect unpaved Batal–Gramphu stretches, rocky patches, water crossings, and sparse fuel/cell service — cross in daylight with backup gear.',
      'Permits & winter timing: Late December brings heavy snow and Manali/Kunzum pass closures — check live highway status; foreign nationals need Inner Line Permits near Tabo/Kaza.',
    ],
    routeStops: [
      { name: 'Shimla / Narkanda', elevation: '2,205m – 2,708m', role: 'Gradual Acclimatization Entry' },
      { name: 'Kalpa / Nako (Kinnaur)', elevation: '2,960m – 3,625m', role: 'Overnight Halt & Valley Corridor' },
      { name: 'Kaza / Key / Chicham / Komic', elevation: '3,800m – 4,587m', role: 'Spiti Cold Desert Circuit' },
      { name: 'Chandratal & Batal–Gramphu', elevation: '4,250m – 4,551m', role: 'Seasonal Kunzum Pass Return' },
    ],
  },
  {
    id: 'meghalaya',
    name: 'Meghalaya',
    country: 'India',
    region: 'Northeast India',
    location: 'Cherrapunji, Dawki & Shillong, Meghalaya',
    categories: ['Nature & Wildlife', 'Adventure', 'Mountains'],
    escapeCategories: ['Forest Adventures', 'Hidden Getaways', 'Mountain Escapes'],
    editorialTag: 'Abode of Monsoon Clouds',
    description:
      'Living root bridges woven above emerald Khasi river canyons, sunlit mist plateaus, and transparent Umngot limestone waters.',
    about:
      'Sculpted by sacred Khasi groves and deep limestone canyons, Meghalaya preserves multi-century Ficus elastica root bridges alongside crystal turquoise river channels.',
    image:
      'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/meghalaya',
    elevation: '490m – 1,961m',
    weather: '19°C Monsoon Mist',
    duration: '3h Highland Drive from Guwahati',
    bestSeason: 'September – May',
    transitGateway: 'Guwahati Railhead (GHY) / LGBI Airport ➔ Shillong & Sohra Plateau',
    startingStation: 'Guwahati Junction (GHY)',
    highlights: [
      'Nongriat Double-Decker Living Root Bridge',
      'Umngot Crystal River at Dawki',
      'Nohkalikai Canyon Cascades',
    ],
    experiences: [
      'Guided descent through misty steps into Nongriat valley groves',
      'Dawn bamboo canoe glide over transparent Umngot waters',
      'Forest ridge walk along Mawphlang Sacred Grove',
    ],
    travelTips: [
      'Start early for Nongriat hikes to return before afternoon canyon cloud cover settles.',
      'Respect local Khasi village cleanliness protocols at Mawlynnong and Mawphlang.',
    ],
    routeStops: [
      { name: 'Guwahati', elevation: '55m', role: 'Brahmaputra Gateway' },
      { name: 'Shillong', elevation: '1,496m', role: 'Pine Ridge Capital' },
      { name: 'Sohra / Dawki', elevation: '1,484m', role: 'Rainforest Gorge' },
    ],
  },
  {
    id: 'munnar',
    aliases: ['kerala-backwaters'],
    name: 'Munnar',
    country: 'India',
    region: 'Kerala',
    location: 'Western Ghats Tea Highlands, Kerala',
    categories: ['Mountains', 'Nature & Wildlife'],
    escapeCategories: ['Mountain Escapes', 'Forest Adventures'],
    editorialTag: 'Western Ghats Tea Cloudscape',
    description:
      'Sculpted emerald tea ridges rolling endlessly into morning cloud banks paired with shola forest trails and wild Nilgiri plateaus.',
    about:
      'Elevated among Kerala’s highest Western Ghats peaks, Munnar blends colonial-era contoured tea estates with biodiversity-rich Eravikulam shola grasslands.',
    image:
      'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/munnar',
    elevation: '1,532m – 2,695m',
    weather: '20°C Cloud Forest',
    duration: '4h Scenic Ascent from Kochi / Aluva',
    bestSeason: 'September – March',
    transitGateway: 'Ernakulam Jn (ERS) / Cochin (COK) ➔ Neriamangalam Forest Ascent ➔ Munnar',
    startingStation: 'Aluva / Ernakulam Jn (ERS)',
    highlights: [
      'Kolukkumalai High-Ridge Sunrise Point',
      'Eravikulam Montane Shola Meadows',
      'Mattupetty Mist Reservoir',
    ],
    experiences: [
      'Pre-dawn cloud-sea horizon watch from Kolukkumalai ridge',
      'Single-estate orthodox tea tasting walk through Chinnakanal',
      'Guided shola grassland naturalist trail inside Eravikulam',
    ],
    travelTips: [
      'Book Eravikulam National Park entry passes online ahead of holiday weekends.',
      'Pair Munnar highlands with Alleppey canals in one seamless Kerala route.',
    ],
    routeStops: [
      { name: 'Kochi / Aluva', elevation: '14m', role: 'Coastal Rail & Air Hub' },
      { name: 'Adimali', elevation: '460m', role: 'Cardamom Foothills' },
      { name: 'Munnar Ridge', elevation: '1,600m', role: 'Tea Estate Sanctuary' },
    ],
  },
  {
    id: 'alleppey',
    name: 'Alleppey',
    country: 'India',
    region: 'Kerala',
    location: 'Vembanad Lagoons & Backwater Canals, Kerala',
    categories: ['Beaches', 'Nature & Wildlife', 'Cultural Experiences'],
    escapeCategories: ['Coastal Retreats', 'Forest Adventures'],
    editorialTag: 'Lagoon & Palm Sanctuary',
    description:
      'Glass-still brackish canals, hand-lashed kettuvallam wooden vessels, and quiet emerald paddy islands framed by Arabian Sea breezes.',
    about:
      'Fed by serene tropical rivers draining into Vembanad Lake, Alleppey’s labyrinth of sunken paddy canals offers slow-water living framed by kingfishers and coconut palms.',
    image:
      'https://images.unsplash.com/photo-1593693411515-c20261bcad6e?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/alleppey',
    elevation: 'Sea Level • Coastal Lagoon',
    weather: '26°C Coastal Breeze',
    duration: '1h 25m Rail from Ernakulam / Kochi',
    bestSeason: 'October – March',
    transitGateway: 'Ernakulam Jn (ERS) ➔ Vande Bharat / Intercity Rail ➔ Alappuzha (ALLP)',
    startingStation: 'Alappuzha Junction (ALLP)',
    highlights: [
      'Silent Dawn Canoeing Along Narrow Kainakary Canals',
      'Restored Teak Kettuvallam Overnight Anchorage',
      'Marari White-Sand Coastal Horizon',
    ],
    experiences: [
      'Sunrise oar canoe excursion before motor vessels depart jetties',
      'Toddy-tapper and spice village walk along Pathiramanal',
      'Dusk Arabian Sea shoreline stroll at Mararikulam',
    ],
    travelTips: [
      'Choose heritage eco-canoes alongside kettuvallams to reach intimate village canals.',
      'Ideal one-train hop south from Kochi or post-highland descend from Munnar.',
    ],
    routeStops: [
      { name: 'Kochi / Ernakulam', elevation: '4m', role: 'Coastal Air & Rail Hub' },
      { name: 'Alappuzha', elevation: '1m', role: 'Lagoon Railhead' },
      { name: 'Marari / Kumarakom', elevation: '2m', role: 'Backwater Sanctuary' },
    ],
  },
  {
    id: 'udaipur',
    aliases: ['rajasthan-palaces'],
    name: 'Udaipur',
    country: 'India',
    region: 'Rajasthan',
    location: 'Lake Pichola & Aravalli Hills, Rajasthan',
    categories: ['Heritage', 'Cultural Experiences'],
    escapeCategories: ['Cultural Journeys', 'Hidden Getaways'],
    editorialTag: 'Marble Palaces on Still Water',
    description:
      'Candlelit marble pavilions moored on tranquil Lake Pichola surrounded by folded Aravalli ridges and quiet heritage havelis.',
    about:
      'Crowned the City of Lakes beneath gentle Aravalli hills, Udaipur turns dawn boat crossings, carved sandstone havelis, and illuminated lakeside palaces into a timeless evening ritual.',
    image:
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/udaipur',
    elevation: '598m • Aravalli Basin',
    weather: '24°C Golden Dusk',
    duration: 'Overnight Mewar Express or Short Air Hop',
    bestSeason: 'September – March',
    transitGateway: 'New Delhi (NDLS) / Jaipur (JP) ➔ Udaipur City Terminal (UDZ)',
    startingStation: 'Udaipur City (UDZ)',
    highlights: [
      'Lake Pichola Twilight Vessel Crossing',
      'City Palace Ivory Mosaic Balconies',
      'Monsoon Palace Sunset Panorama',
    ],
    experiences: [
      'Quiet dusk cruise curving past Jag Mandir marble arches',
      'Architectural walk through Lal Ghat lantern-lit lanes',
      'Morning panorama from Sajjangarh Monsoon Crest',
    ],
    travelTips: [
      'Stay along Lal Ghat or Fateh Sagar promenade for pedestrian access at sunrise.',
      'Combine smoothly with Jaipur via daytime Vande Bharat or sleeper heritage rail.',
    ],
    routeStops: [
      { name: 'Jaipur Jn', elevation: '431m', role: 'Rajputana Rail Link' },
      { name: 'Chittorgarh', elevation: '394m', role: 'Historic Citadel' },
      { name: 'Udaipur', elevation: '598m', role: 'Lake Sanctuary' },
    ],
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    country: 'India',
    region: 'Rajasthan',
    location: 'Amber Ridge & Walled Sandstone City, Rajasthan',
    categories: ['Heritage', 'Cultural Experiences'],
    escapeCategories: ['Cultural Journeys'],
    editorialTag: 'Terracotta Royal Architecture',
    description:
      'Carved rose sandstone courtyards, geometric astronomical sundials, and amber hill battlements catching late afternoon desert gold.',
    about:
      'Designed along classical Vastu proportions in rose-terracotta stone, Jaipur balances hilltop Rajput bastions at Amer and Nahargarh with precision stone astronomy and living artisan ateliers.',
    image:
      'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/jaipur',
    elevation: '431m • Aravalli Plains',
    weather: '25°C Desert Sun',
    duration: '4h 30m Shatabdi / Vande Bharat from Delhi',
    bestSeason: 'October – March',
    transitGateway: 'New Delhi (NDLS) ➔ Ajmer Shatabdi Express to Jaipur Junction (JP)',
    startingStation: 'Jaipur Junction (JP)',
    highlights: [
      'Amer Fort Dawn Ramparts & Mirror Palace',
      'Jantar Mantar Masonry Celestial Instruments',
      'Hawa Mahal Honeycomb Facade',
    ],
    experiences: [
      'Morning light ascent up Panna Meena geometric stepwell & Amer',
      'Twilight panoramic horizon overlook from Nahargarh ramparts',
      'Guided heritage block-print & silver craft atelier visit in Johari Bazaar',
    ],
    travelTips: [
      'Visit Amer Fort at opening hour (08:00) for calm sandstone courtyards.',
      'Morning Ajmer Shatabdi / Vande Bharat arrives right in time for mid-morning heritage walks.',
    ],
    routeStops: [
      { name: 'New Delhi', elevation: '216m', role: 'High-Speed Rail Origin' },
      { name: 'Alwar', elevation: '271m', role: 'Aravalli Valley Pass' },
      { name: 'Jaipur', elevation: '431m', role: 'Royal Walled Capital' },
    ],
  },
  {
    id: 'varanasi',
    name: 'Varanasi',
    country: 'India',
    region: 'Uttar Pradesh',
    location: 'Dasaswamedh, Assi & Sarnath Ghats, Uttar Pradesh',
    categories: ['Heritage', 'Cultural Experiences'],
    escapeCategories: ['Cultural Journeys'],
    editorialTag: 'Living Crescent of Light',
    description:
      'Century-worn sandstone ghats curving above calm dawn waters, brass oil lamps glowing at dusk, and timeless stone silence at Sarnath.',
    about:
      'Along a sweeping westward bend of the Ganga, Varanasi’s eighty-eight terraced stone ghats host unbroken dawn meditation, silk handlooms, and luminous dusk rituals.',
    image: '/images/varanasi-ganga-aarti.webp',
    slug: '/destinations/varanasi',
    elevation: '80m • Ganga Crescent',
    weather: '23°C Riverside',
    duration: '8h Vande Bharat from New Delhi',
    bestSeason: 'October – March',
    transitGateway: 'New Delhi (NDLS) ➔ Vande Bharat Express to Varanasi Jn (BSB)',
    startingStation: 'Varanasi Junction (BSB)',
    highlights: [
      'Quiet Oar Boat Traverse at First Light',
      'Dashashwamedh Riverfront Brass Aarti',
      'Sarnath Dhamek Stupa Courtyards',
    ],
    experiences: [
      'Silent dawn boat passage from Assi Ghat past Chet Singh stone bastion',
      'Afternoon visit to tranquil Sarnath Buddhist garden sanctuaries',
      'Subah-e-Banaras classical flute recital overlooking the rising sun',
    ],
    travelTips: [
      'Board wooden rowboats rather than loud motorized ferries at dawn for tranquil acoustics.',
      'The Vande Bharat Express connects New Delhi directly to Varanasi Junction in 8 hours.',
    ],
    routeStops: [
      { name: 'New Delhi', elevation: '216m', role: 'Vande Bharat Origin' },
      { name: 'Prayagraj', elevation: '98m', role: 'Confluence Stop' },
      { name: 'Varanasi Ghats', elevation: '80m', role: 'Heritage Riverhead' },
    ],
  },
  {
    id: 'andaman-islands',
    aliases: ['andaman'],
    name: 'Andaman Islands',
    country: 'India',
    region: 'Andaman Archipelago',
    location: 'Swaraj Dweep (Havelock) & Shaheed Dweep',
    categories: ['Beaches', 'Nature & Wildlife', 'Adventure'],
    escapeCategories: ['Coastal Retreats', 'Forest Adventures'],
    editorialTag: 'Coral Archipelago Horizons',
    description:
      'Crescent white coral beaches tucked below virgin tropical rainforest canopies, bioluminescent coves, and calm turquoise lagoons.',
    about:
      'Scattered across the deep blue Andaman Sea, Swaraj and Shaheed Dweep shelter tall rainforest mahua trees dropping straight down onto calm coral crescents.',
    image:
      'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/andaman-islands',
    elevation: 'Sea Level – 167m',
    weather: '27°C Island Breeze',
    duration: '90min Catamaran from Port Blair',
    bestSeason: 'November – April',
    transitGateway: 'Port Blair (IXZ) ➔ Haddo Jetty High-Speed Catamaran ➔ Swaraj Dweep',
    startingStation: 'Port Blair Airport / Haddo Pier (IXZ)',
    highlights: [
      'Radhanagar Dusk Pacific Coastline',
      'Elephant Reef Morning Snorkel Corridor',
      'Neil Island Natural Coral Arch',
    ],
    experiences: [
      'Night bioluminescence kayak glide inside sheltered mangrove creeks',
      'Twilight walk along sweeping white sands of Radhanagar Beach',
      'Inter-island catamaran crossing past emerald archipelagos',
    ],
    travelTips: [
      'Book private inter-island catamaran tickets (Makruzz/Nautika) in advance during December–February.',
      'Carry biodegradable reef-safe sunscreen around Elephant and Laxmanpur reefs.',
    ],
    routeStops: [
      { name: 'Port Blair', elevation: '16m', role: 'Archipelago Air Gateway' },
      { name: 'Swaraj Dweep', elevation: '5m', role: 'Main Island Harbor' },
      { name: 'Shaheed Dweep', elevation: '4m', role: 'Quiet Coral Sanctuary' },
    ],
  },
  {
    id: 'tawang',
    name: 'Tawang',
    country: 'India',
    region: 'Arunachal Pradesh',
    location: 'Sela Pass & Eastern Himalayan Ridge',
    categories: ['Mountains', 'Cultural Experiences', 'Adventure'],
    escapeCategories: ['Mountain Escapes', 'Hidden Getaways', 'Cultural Journeys'],
    editorialTag: 'Cloud Frontier Monastery',
    description:
      'Dramatic 4,170-meter high-altitude passes, fluttering prayer flags veiled in drifting cloud, and the luminous sanctuary of Tawang Galden Namgey.',
    about:
      'Rising high above Kameng river valleys in Arunachal Pradesh, Tawang houses India’s largest Himalayan monastery guarded by snow-rimmed glacier tarns along Sela Pass.',
    image:
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/tawang',
    elevation: '3,048m – 4,170m',
    weather: '10°C Mist Ridge',
    duration: 'Overland Mountain Ascent via Dirang',
    bestSeason: 'March – June & September – November',
    transitGateway: 'Guwahati (GHY) / Tezpur ➔ Bomdila & Sela Pass ➔ Tawang Monastery',
    startingStation: 'Guwahati Junction / Rangapara (RPAN)',
    highlights: [
      'Sela High-Altitude Alpine Lake & Pass',
      'Tawang Monastery Stone Courtyards',
      'Madhuri Glacial Valley Cedar Lakes',
    ],
    experiences: [
      'Overnight stopover in stone-walled Dirang valley apple orchards',
      'Morning prayer lamp lighting at Tawang Galden Namgey',
      'High-altitude lake loop across Sangetsar (Madhuri Lake)',
    ],
    travelTips: [
      'Secure an Arunachal Inner Line Permit (ILP) online before crossing Bhalukpong gate.',
      'Break the ascent from Guwahati with a restful night in Dirang (1,497m).',
    ],
    routeStops: [
      { name: 'Guwahati / Tezpur', elevation: '55m', role: 'Assam Plains Gateway' },
      { name: 'Dirang Valley', elevation: '1,497m', role: 'Riverside Acclimatization' },
      { name: 'Tawang Ridge', elevation: '3,048m', role: 'Eastern Himalaya Horizon' },
    ],
  },
  {
    id: 'darjeeling',
    name: 'Darjeeling',
    country: 'India',
    region: 'West Bengal',
    location: 'Batasia Loop & Tiger Hill, West Bengal',
    categories: ['Mountains', 'Heritage', 'Cultural Experiences'],
    escapeCategories: ['Mountain Escapes', 'Cultural Journeys'],
    editorialTag: 'UNESCO Steam Heritage Railway',
    description:
      'Historic narrow-gauge steam locomotives spiraling along steep Kanchenjunga slopes steeped in mist and century-old estate tea.',
    about:
      'Clinging to a cloud-wrapped Himalayan spur facing the Kanchenjunga massif, Darjeeling pairs UNESCO steam rail loops with Victorian stone tea estates.',
    image:
      'https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/darjeeling',
    elevation: '2,042m – 2,590m',
    weather: '15°C Mountain Mist',
    duration: '7h Heritage Hill Train from New Jalpaiguri',
    bestSeason: 'March – May & October – December',
    transitGateway: 'New Jalpaiguri (NJP) / Bagdogra (IXB) ➔ Darjeeling Himalayan Railway (DJ)',
    startingStation: 'New Jalpaiguri Junction (NJP)',
    highlights: [
      'First Light over Kanchenjunga Massif',
      'Batasia Loop Spiral Steam Descent',
      'Single-Origin Estate Tea Gardens',
    ],
    experiences: [
      'Joy ride aboard UNESCO coal-steam locomotive curling through Batasia Loop',
      'First-flush single-estate tasting inside Happy Valley Tea Garden',
      'Quiet dawn lookout toward Kanchenjunga from Tiger Hill ridge',
    ],
    travelTips: [
      'Clear crisp visibility of Kanchenjunga peaks peaks from October through mid-December.',
      'Book Vistadome heritage toy-train windows on IRCTC prior to arrival at NJP.',
    ],
    routeStops: [
      { name: 'New Jalpaiguri', elevation: '123m', role: 'Broad Gauge Gateway' },
      { name: 'Kurseong', elevation: '1,482m', role: 'Misty Tea Station' },
      { name: 'Darjeeling', elevation: '2,042m', role: 'Himalayan Terminal' },
    ],
  },
  {
    id: 'coorg',
    name: 'Coorg',
    country: 'India',
    region: 'Karnataka',
    location: 'Kodagu Forest Highlands, Karnataka',
    categories: ['Nature & Wildlife', 'Adventure', 'Mountains'],
    escapeCategories: ['Forest Adventures', 'Mountain Escapes'],
    editorialTag: 'Shola Forest & Spice Sanctuary',
    description:
      'Rain-washed shade coffee estates, ancient sacred groves, and mist-draped Western Ghats ridges above quiet valley waterfalls.',
    about:
      'Tucked in the misty Kodagu fold of Karnataka’s Western Ghats, Coorg shelters old-growth silver-oak coffee plantations, wild cardamom ridges, and misty peak trails.',
    image:
      'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/coorg',
    elevation: '900m – 1,748m',
    weather: '21°C Highland Dew',
    duration: '5h from Bengaluru via Mysuru Shatabdi',
    bestSeason: 'September – March',
    transitGateway: 'Bengaluru (SBC) ➔ Mysuru Shatabdi Express (MYS) ➔ Madikeri Forest Corridor',
    startingStation: 'Mysuru Junction (MYS)',
    highlights: [
      'Tadiandamol Shola Crest Trek',
      'Madikeri Heritage Arabica Estate Walks',
      'Pushpagiri Reserve Cloud Cover',
    ],
    experiences: [
      'Estate botanical & bean-to-cup spice tour beneath shade canopies',
      'Morning ridge hike to Tadiandamol highest peak in Kodagu',
      'Twilight mist overlook from Raja’s Seat stone gardens',
    ],
    travelTips: [
      'Post-monsoon October–November brings lush emerald hills and full cascading waterfalls.',
      'Rail to Mysuru paired with a hillside coach avoids Bengaluru–Mysuru weekend road delays.',
    ],
    routeStops: [
      { name: 'Bengaluru', elevation: '920m', role: 'Rail Origin' },
      { name: 'Mysuru Jn', elevation: '763m', role: 'Transfer Hub' },
      { name: 'Madikeri / Coorg', elevation: '1,150m', role: 'Ghats Sanctuary' },
    ],
  },
  {
    id: 'hampi',
    name: 'Hampi',
    country: 'India',
    region: 'Karnataka',
    location: 'Tungabhadra Boulder Ruins, Karnataka',
    categories: ['Heritage', 'Cultural Experiences'],
    escapeCategories: ['Cultural Journeys', 'Hidden Getaways'],
    editorialTag: 'Granite Empire Ruins',
    description:
      'Monolithic Vijayanagara stone chariots, sculptural temple colonnades, and burnt-amber granite boulder hills mirrored in the Tungabhadra.',
    about:
      'Across a surreal landscape of towering golden-rose boulders sculpted by the Tungabhadra river, Hampi preserves the grand sandstone mandapas and bazaars of Vijayanagara.',
    image:
      'https://images.unsplash.com/photo-1600100397608-f010f423b971?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/hampi',
    elevation: '467m • Deccan Plateau',
    weather: '26°C Crisp Morning',
    duration: 'Overnight Hampi Express from Bengaluru',
    bestSeason: 'October – February',
    transitGateway: 'Bengaluru (SBC) / Hubballi ➔ Hosapete Junction (HPT) ➔ Hampi Stone Ruins',
    startingStation: 'Hosapete Junction (HPT)',
    highlights: [
      'Vittala Musical Pillars & Stone Chariot',
      'Matanga Hill Dawn Granite Panorama',
      'Coracle Drift Along Tungabhadra Gorge',
    ],
    experiences: [
      'Sunrise climb up Matanga Hill overlooking ancient boulder spires',
      'Bicycle or e-rickshaw circuit past Royal Enclosure & Lotus Mahal',
      'Traditional bamboo coracle river crossing beneath cliffside shrines',
    ],
    travelTips: [
      'Stay in quiet Kamalapur or across the river in Sanapur for sunset boulder views.',
      'Overnight rail into Hosapete Junction leaves only a 25-minute transfer into the temple valley.',
    ],
    routeStops: [
      { name: 'Bengaluru City', elevation: '920m', role: 'Rail Origin' },
      { name: 'Hosapete Jn', elevation: '480m', role: 'UNESCO Rail Gateway' },
      { name: 'Hampi Ruins', elevation: '467m', role: 'Architectural Sanctuary' },
    ],
  },
  {
    id: 'netarhat',
    name: 'Netarhat',
    country: 'India',
    region: 'Jharkhand',
    location: 'Chota Nagpur Sal Plateau, Jharkhand',
    categories: ['Nature & Wildlife', 'Mountains'],
    escapeCategories: ['Hidden Getaways', 'Forest Adventures', 'Mountain Escapes'],
    editorialTag: 'Queen of Chota Nagpur',
    description:
      'Unspoiled sal-forest highland plateaus, mist-filled valleys at Magnolia Point, and solitary crimson sunsets above Eastern India.',
    about:
      'Perched atop Jharkhand’s forested Pat plateau at 1,071 meters, Netarhat remains one of India’s quietest hill sanctuaries, draped in bamboo groves, pine avenues, and misty dawn horizons.',
    image: '/images/netarhat-koel-view.webp',
    slug: '/destinations/netarhat',
    elevation: '1,071m • Laterite Plateau',
    weather: '18°C Sal Forest Breeze',
    duration: '3h 45m Forest Ascent from Ranchi',
    bestSeason: 'October – March',
    transitGateway: 'Ranchi Jn (RNC) / Hatia (HTE) ➔ Lohardaga Pine & Sal Ascent ➔ Netarhat',
    startingStation: 'Ranchi Junction (RNC)',
    highlights: [
      'Magnolia Point Horizon Dusk Vista',
      'Koel River & Upper Ghaghri Cascades',
      'Quiet Sal & Bamboo Canopy Trails',
    ],
    experiences: [
      'Quiet sunrise reflection from Koel View Point mist cliffs',
      'Pine-lined heritage ridge stroll leading toward Magnolia Point',
      'Deep sal forest excursion past Upper Ghaghri and Lodh Falls',
    ],
    travelTips: [
      'Ranchi Airport and Hatia Railhead provide direct links before the forested ascent.',
      'Evenings turn delightfully crisp between November and February—pack warm woolens.',
    ],
    routeStops: [
      { name: 'Ranchi Jn', elevation: '651m', role: 'Broad Gauge Gateway' },
      { name: 'Ghaghra Ridge', elevation: '820m', role: 'Forested Ascent' },
      { name: 'Netarhat Plateau', elevation: '1,071m', role: 'Highland Retreat' },
    ],
  },
  {
    id: 'valley-of-flowers',
    name: 'Valley of Flowers',
    country: 'India',
    region: 'Uttarakhand',
    location: 'Pushpawati Gorge, Garhwal Himalayas',
    categories: ['Nature & Wildlife', 'Mountains', 'Adventure'],
    escapeCategories: ['Mountain Escapes', 'Forest Adventures', 'Hidden Getaways'],
    editorialTag: 'UNESCO Alpine Meadow Basin',
    description:
      'High-altitude Garhwal amphitheater where monsoon mists awaken rare Himalayan flora beside turquoise glacial meltwater streams.',
    about:
      'Framed by snow-covered Garhwal massifs along the Pushpawati river, this UNESCO biosphere basin blooms briefly each monsoon with hundreds of endemic alpine species.',
    image:
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85',
    slug: '/destinations/valley-of-flowers',
    elevation: '3,352m – 3,658m',
    weather: '12°C Alpine Dew',
    duration: 'Rishikesh Rail ➔ Govindghat Trail Ascent',
    bestSeason: 'July – September',
    transitGateway: 'New Delhi (NDLS) ➔ Haridwar / Rishikesh (YNRK) ➔ Govindghat ➔ Ghangaria',
    startingStation: 'Yog Nagari Rishikesh (YNRK)',
    highlights: [
      'Pushpawati River Glacial Canyon Walk',
      'UNESCO Floral Meadow Conservation Basin',
      'Hemkund Sahib High-Altitude Sanctuary',
    ],
    experiences: [
      'Botanical valley walk across blooming alpine Pushpawati meadows',
      'High-altitude ascent to emerald Hemkund glacial lake',
      'Riverside camp stay beneath cedar valleys at Ghangaria',
    ],
    travelTips: [
      'Valley opens strictly between June and October, peaking during mid-July to August.',
      'Start the valley entry walk from Ghangaria at 07:00 before afternoon drizzle.',
    ],
    routeStops: [
      { name: 'Haridwar / Rishikesh', elevation: '372m', role: 'Railhead Foothills' },
      { name: 'Govindghat / Ghangaria', elevation: '3,049m', role: 'Trailhead Basecamp' },
      { name: 'Valley Basin', elevation: '3,658m', role: 'UNESCO Sanctuary' },
    ],
  },
];

export const featuredDestination = destinationsCollection[0];
