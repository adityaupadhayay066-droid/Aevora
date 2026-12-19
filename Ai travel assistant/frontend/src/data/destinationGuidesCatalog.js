import { destinationsCollection } from './destinationsData';

/**
 * Rich destination guide catalog combining Aveora's curated sanctuaries
 * with major gateway cities and mountain retreats so every searched route
 * yields authentic attractions, categorized local activities, seasonal notes,
 * and a day-by-day guide outline.
 */
const SUPPLEMENTAL_DESTINATION_GUIDES = [
  {
    id: 'manali',
    aliases: ['kullu', 'manali', 'solang', 'rohtang'],
    name: 'Manali',
    region: 'Himachal Pradesh',
    location: 'Kullu Valley & Pir Panjal Foothills, Himachal Pradesh',
    elevation: '2,050m • Upper Beas Valley',
    weather: '6°C – 16°C Crisp Alpine Air (Typical Winter–Spring)',
    bestSeason: 'March – June & October – February',
    lat: 32.2432,
    lng: 77.1892,
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Set along the rushing Beas River surrounded by deodar forests and snow-draped Pir Panjal ridges, Manali balances quiet heritage hamlets with high-altitude valley passes.',
    whyVisit:
      'Seamless base combining cedar forest temples, Solang snow meadows, riverside Old Manali cafés, and gateway access to Atal Tunnel & Lahaul.',
    highlights: [
      'Hidimba Devi Cedar Forest Sanctuary',
      'Old Manali Riverside Lanes & Bridge',
      'Solang Valley Glacial Bowl',
    ],
    attractions: [
      {
        id: 'manali-hadimba',
        name: 'Hidimba Devi Temple & Van Vihar',
        description:
          '16th-century pagoda-roofed timber shrine framed by ancient deodar trees overlooking Dhungri village.',
        whyWorthVisiting:
          'Distinctive wooden Himachal architecture set inside peaceful old-growth cedar groves away from highway traffic.',
        duration: '1.5 – 2 hrs',
        location: 'Dhungri Reserve Forest, Manali',
        lat: 32.2484,
        lng: 77.1809,
        image:
          'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1000&q=80',
      },
      {
        id: 'manali-old',
        name: 'Old Manali & Manalsu River Promenade',
        description:
          'Cobblestone hillside village known for traditional kath-kuni slate homes, orchard trails, and artisanal trout cafés.',
        whyWorthVisiting:
          'Unrushed bohemian walk linking Manu Temple slopes with fresh riverside bakeries.',
        duration: '2 – 3 hrs',
        location: 'Old Manali, across Manalsu Bridge',
        lat: 32.2564,
        lng: 77.1778,
        image:
          'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1000&q=80',
      },
      {
        id: 'manali-solang',
        name: 'Solang Valley & Anjani Mahadev Meadow',
        description:
          'Open alpine bowl surrounded by Hanuman Tibba ridges offering winter snow activities and scenic summer pastures.',
        whyWorthVisiting:
          'Panoramic mountain wall views easily reached in 35 minutes north toward Atal Tunnel.',
        duration: '3 – 4 hrs',
        location: 'Solang Nalla (14 km north of Manali)',
        lat: 32.3164,
        lng: 77.1574,
        image:
          'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1000&q=80',
      },
      {
        id: 'manali-naggar',
        name: 'Naggar Castle & Roerich Art Estate',
        description:
          'Medieval Kullu royal stone-and-timber courtyard fortress and Himalayan museum perched above orchards on the left bank.',
        whyWorthVisiting:
          'Spectacular sweeping terrace panorama across the entire Beas Valley without crowds.',
        duration: '2 – 2.5 hrs',
        location: 'Naggar Village (21 km south of Manali)',
        lat: 32.1139,
        lng: 77.1678,
        image:
          'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=80',
      },
    ],
    activities: [
      {
        id: 'act-manali-1',
        title: 'Old Manali Orchard & Café Heritage Walk',
        category: 'Local Markets',
        duration: '2.5 hrs',
        detail:
          'Browse hand-loomed Kullu woolens along Mall Road before crossing into Old Manali for roasted Himachali coffee and riverside trails.',
      },
      {
        id: 'act-manali-2',
        title: 'Jogini Waterfall Forest Hike from Vashisht',
        category: 'Nature',
        duration: '3 hrs',
        detail:
          'Moderate pine-shaded footpath past terraced apple orchards leading to the upper cascade viewpoints.',
      },
      {
        id: 'act-manali-3',
        title: 'Solang Valley Ropeway & Paragliding Corridor',
        category: 'Adventure',
        duration: '3 – 4 hrs',
        detail:
          'Seasonal thermal paragliding launches, snow trekking in winter, and Mount Phatru gondola ascent.',
      },
      {
        id: 'act-manali-4',
        title: 'Fresh Himalayan River Trout & Siddu Tasting',
        category: 'Food',
        duration: '1.5 hrs',
        detail:
          'Sample pan-seared Kullu trout paired with steamed walnut-stuffed Siddu bread at a riverside kitchen.',
      },
      {
        id: 'act-manali-5',
        title: 'Sunrise Frame at Atal Tunnel South Portal & Sissu Falls',
        category: 'Photography',
        duration: '4 hrs',
        detail:
          'Cross into Lahaul Valley for dramatic high-desert peaks mirrored over Chandra River rapids.',
      },
      {
        id: 'act-manali-6',
        title: 'Vashisht Hot Springs & Van Vihar Cedar Walk',
        category: 'Family-Friendly',
        duration: '2 hrs',
        detail:
          'Relaxed level woodland pathways ideal for families with hot geothermal mineral baths nearby.',
      },
    ],
    travelTips: [
      'Take the scenic left-bank road via Naggar rather than the main highway when travelling between Kullu and Manali.',
      'Start Solang Valley & Atal Tunnel drives before 8:30 AM to beat midday bottleneck traffic.',
      'If heading beyond Solang toward Sissu/Rohtang in winter, carry insulated windproof layers.',
    ],
    localFoodNotes:
      'Known locally for Kullu grilled trout, Siddu steamed wheat dumplings with ghee, Dham festive thali, and Tibetan thukpa in Old Manali.',
  },
  {
    id: 'shimla',
    aliases: ['shimla', 'kalka', 'kufri'],
    name: 'Shimla',
    region: 'Himachal Pradesh',
    location: 'Shimla Ridge & Kalka-Shimla Heritage Line',
    elevation: '2,276m • Lower Himalaya',
    weather: '10°C – 18°C Crisp Pine Air (Seasonal Estimate)',
    bestSeason: 'March – June & October – February',
    lat: 31.1048,
    lng: 77.1734,
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Reached via the UNESCO narrow-gauge mountain railway, Shimla perches across pine-clad ridges of Victorian timber architecture and quiet forest trails.',
    whyVisit:
      'Iconic 102-tunnel mountain rail approach paired with traffic-free ridge promenades and sweeping Dhauladhar views.',
    highlights: [
      'The Ridge & Christ Church Promenade',
      'Kalka–Shimla UNESCO Heritage Railway',
      'Jakhoo Deodar Ridge & Viceregal Lodge',
    ],
    attractions: [
      {
        id: 'shimla-ridge',
        name: 'The Ridge & Christ Church Horizon',
        description:
          'Open cedar-lined promenade in the heart of Shimla anchored by neo-Gothic stained glass architecture.',
        whyWorthVisiting:
          'Vehicle-free promenade offering unobstructed twilight views over snow-covered northern ranges.',
        duration: '1.5 – 2 hrs',
        location: 'Central Ridge, Shimla',
        lat: 31.1042,
        lng: 77.1768,
      },
      {
        id: 'shimla-viceregal',
        name: 'Viceregal Lodge (IIAS Heritage Estate)',
        description:
          '1888 Scottish Baronial limestone mansion perched atop Observatory Hill with manicured botanical lawns.',
        whyWorthVisiting:
          'Impeccably preserved teak interiors steeped in modern Indian history surrounded by pine ridges.',
        duration: '2 hrs',
        location: 'Observatory Hill, Boileauganj',
        lat: 31.1027,
        lng: 77.1436,
      },
      {
        id: 'shimla-jakhoo',
        name: 'Jakhoo Hilltop Cedar Trail',
        description:
          'The highest ridge point of Shimla, wrapped in dense deodar woodland above the main bazaar.',
        whyWorthVisiting:
          'Panoramic 360-degree sunrise vista accessible via forest walk or aerial ropeway.',
        duration: '2 hrs',
        location: 'Jakhoo Peak (2,455m)',
        lat: 31.1008,
        lng: 77.1846,
      },
    ],
    activities: [
      {
        id: 'act-shimla-1',
        title: 'Ride the Heritage Kalka–Shimla Mountain Railway',
        category: 'Heritage & Culture',
        duration: '4.5 hrs',
        detail:
          'Glide across Barog arched stone viaducts and mountain pines aboard the UNESCO narrow-gauge toy train.',
      },
      {
        id: 'act-shimla-2',
        title: 'Mall Road, Lakkar Bazaar & Scandal Point Walk',
        category: 'Local Markets',
        duration: '2 hrs',
        detail:
          'Browse hand-carved cedar crafts at Lakkar Bazaar and pause at historic hill bakeries along the promenade.',
      },
      {
        id: 'act-shimla-3',
        title: 'Glen & Chadwick Falls Woodland Hike',
        category: 'Nature',
        duration: '2.5 hrs',
        detail:
          'Cool shaded trail descending through oak and rhododendron canopy to forested cascades.',
      },
      {
        id: 'act-shimla-4',
        title: 'Himachali Madra, Sidu & Heritage Bakery Tea',
        category: 'Food',
        duration: '1.5 hrs',
        detail:
          'Enjoy traditional slow-cooked Madra or cinnamon buns with Himalayan Kangra tea on The Ridge.',
      },
    ],
    travelTips: [
      'Private vehicles are restricted near Mall Road & The Ridge—book stays close to pedestrian lifts or Cart Road.',
      'Pre-book Shivalik Deluxe or Vistadome toy train seats ahead of peak summer weekends.',
    ],
    localFoodNotes:
      'Known for slow-simmered Chana Madra, Babru stuffed flatbreads, and colonial-era bakeries along Mall Road.',
  },
  {
    id: 'goa',
    aliases: ['goa', 'panjim', 'madgaon', 'thivim'],
    name: 'Goa',
    region: 'Konkan Coast',
    location: 'Panjim Latin Quarter, Old Goa & Southern Coves',
    elevation: '7m • Arabian Sea Coast',
    weather: '26°C – 32°C Coastal Breeze (Seasonal Estimate)',
    bestSeason: 'November – March',
    lat: 15.4909,
    lng: 73.8278,
    image:
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Ochre-washed Portuguese heritage lanes in Fontainhas meet serene Arabian Sea coves, spiced Mandovi estuaries, and centuries-old laterite sea forts.',
    whyVisit:
      'Effortless blend of tranquil south-coast coves, Indo-Portuguese architecture, mangrove backwaters, and coastal Konkan cuisine.',
    highlights: [
      'Fontainhas Latin Quarter Heritage Precinct',
      'Agonda & Palolem Calm Southern Coves',
      'Chorao & Divar Island Backwaters',
    ],
    attractions: [
      {
        id: 'goa-fontainhas',
        name: 'Fontainhas Latin Quarter, Panjim',
        description:
          'Terracotta-roofed villas and shaded balconies preserved from 19th-century Panjim riverfront neighborhoods.',
        whyWorthVisiting:
          'Quiet walkable heritage lanes filled with ceramic studios, heritage bakeries, and intimate Konkan bistros.',
        duration: '2 hrs',
        location: 'Altinho Hill Foothills, Panjim',
        lat: 15.4959,
        lng: 73.8316,
      },
      {
        id: 'goa-chapora',
        name: 'Chapora & Aguada Seafront Laterite Bastions',
        description:
          'Red laterite cliff ramparts overlooking fishing harbours where rivers meet the Arabian Sea.',
        whyWorthVisiting:
          'Dramatic golden-hour sunset contours above the coastline.',
        duration: '1.5 – 2 hrs',
        location: 'North & Central Headlands, Goa',
        lat: 15.6061,
        lng: 73.7365,
      },
      {
        id: 'goa-divar',
        name: 'Divar & Chorao Ferry Island Sanctuary',
        description:
          'Lush river islands reached via flat-deck public ferries across the Mandovi River.',
        whyWorthVisiting:
          'Preserved village stillness, Dr. Salim Ali mangrove birdlife, and old hilltop churches.',
        duration: '3 hrs',
        location: 'Mandovi Estuary, Old Goa Ferry',
        lat: 15.5177,
        lng: 73.8962,
      },
    ],
    activities: [
      {
        id: 'act-goa-1',
        title: 'Mangrove Backwater Kayaking at Dawn',
        category: 'Nature',
        duration: '2.5 hrs',
        detail:
          'Paddle silently beside kingfishers through sheltered Sal and Chorao tidal creeks.',
      },
      {
        id: 'act-goa-2',
        title: 'Guided Fontainhas Art, Architecture & Bakery Walk',
        category: 'Heritage & Culture',
        duration: '2 hrs',
        detail:
          'Explore azulejo tile facades, wood-fired poee bakeries, and historic chapels at morning light.',
      },
      {
        id: 'act-goa-3',
        title: 'Saraswat Fish Curry, Poi & Bebinca Tasting',
        category: 'Food',
        duration: '1.5 hrs',
        detail:
          'Experience kokum-infused coastal curries, fresh sea catch, and layered Goan desserts.',
      },
      {
        id: 'act-goa-4',
        title: 'Mapusa Friday Spice & Clay Pottery Market',
        category: 'Local Markets',
        duration: '2 hrs',
        detail:
          'Browse sun-dried chilies, roasted cashews, sea salt, and local Konkani kitchenware.',
      },
    ],
    travelTips: [
      'Split your stay cleanly or pick one zone—North Goa (Assagao/Anjuna) for cafés, South Goa (Agonda/Palolem) for quiet beaches.',
      'Pre-arrange app-verified transfers or rentals from Mopa (GOX), Dabolim (GOI), or Thivim/Madgaon stations.',
    ],
    localFoodNotes:
      'Must-try regional flavors include Goan coconut prawn curry with red-rice ukde, fresh wood-fired poee bread, and slow-baked Bebinca.',
  },
  {
    id: 'delhi',
    aliases: ['delhi', 'new delhi', 'ndls', 'del'],
    name: 'New Delhi',
    region: 'Delhi NCR',
    location: 'Lutyens Gardens, Sufi Courtyards & Mughal Monuments',
    elevation: '216m • Yamuna Plains',
    weather: '18°C – 28°C Clear Sun (Seasonal Estimate)',
    bestSeason: 'October – March',
    lat: 28.6139,
    lng: 77.209,
    image:
      'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Across layered sandstone citadels, tree-canopied Mughal gardens, and bustling spice bazaars, Delhi preserves eight historic cities inside a vibrant modern capital.',
    whyVisit:
      'World-class UNESCO Mughal heritage sites coupled with botanical retreats and storied Old Delhi culinary trails.',
    highlights: [
      'Humayun’s Tomb & Sunder Nursery Gardens',
      'Qutub Minar & Mehrauli Heritage Park',
      'Lodhi Colony Art District & Lodhi Gardens',
    ],
    attractions: [
      {
        id: 'del-humayun',
        name: 'Humayun’s Tomb & Sunder Nursery Sanctuary',
        description:
          '16th-century Persian-inspired sandstone charbagh tomb paired with a 90-acre restored botanical park.',
        whyWorthVisiting:
          'Warm red sandstone proportions at dawn right beside manicured water channels and weekend organic markets.',
        duration: '2.5 hrs',
        location: 'Nizamuddin East, New Delhi',
        lat: 28.5933,
        lng: 77.2507,
      },
      {
        id: 'del-lodhi',
        name: 'Lodhi Gardens & Lodhi Art District',
        description:
          'Quiet 15th-century Sayyid and Lodi stone domes surrounded by flowering avenues and open-air street murals.',
        whyWorthVisiting:
          'Beloved morning walking retreat combining peaceful greenery and outdoor contemporary art.',
        duration: '2 hrs',
        location: 'Lodhi Road, Central Delhi',
        lat: 28.5931,
        lng: 77.2197,
      },
      {
        id: 'del-qutub',
        name: 'Qutub Minar & Mehrauli Archaeological Park',
        description:
          'Soaring fluted sandstone minaret framed by carved stone colonnades and 100 acres of ancient forest ruins.',
        whyWorthVisiting:
          'Layered stone craftsmanship spanning 900 years of Delhi architectural history.',
        duration: '2 hrs',
        location: 'Mehrauli, South Delhi',
        lat: 28.5244,
        lng: 77.1855,
      },
    ],
    activities: [
      {
        id: 'act-del-1',
        title: 'Old Delhi Heritage & Culinary Bazaar Walk',
        category: 'Food',
        duration: '3 hrs',
        detail:
          'Explore Khari Baoli spice terraces, historic Haveli Dharampura lanes, and classic jalebi & chaat kitchens.',
      },
      {
        id: 'act-del-2',
        title: 'Dawn Botanical Stroll in Sunder Nursery',
        category: 'Nature',
        duration: '1.5 – 2 hrs',
        detail:
          'Walk sandstone lotus ponds, microhabitat gardens, and Mughal pavilions in golden morning light.',
      },
      {
        id: 'act-del-3',
        title: 'Dilli Haat Crafts & Regional Handicraft Trail',
        category: 'Local Markets',
        duration: '2 hrs',
        detail:
          'Discover handloom weavers, block printers, and state food stalls in an open-air village courtyard.',
      },
    ],
    travelTips: [
      'Use Delhi Metro & Airport Express to glide past peak road traffic between Old Delhi and South Delhi monuments.',
      'Plan outdoor heritage walks early morning between 7:00 AM and 10:30 AM.',
    ],
    localFoodNotes:
      'Iconic local flavors span Old Delhi’s Chole Bhature and Paratha lanes, Bedmi Poori breakfasts, and regional state bhavan thalis.',
  },
  {
    id: 'mumbai',
    aliases: ['mumbai', 'bombay', 'csmt', 'bom'],
    name: 'Mumbai',
    region: 'Maharashtra',
    location: 'South Mumbai Art Deco & Harbor Coastline',
    elevation: '14m • Arabian Sea Harbor',
    weather: '25°C – 32°C Maritime Breeze (Seasonal Estimate)',
    bestSeason: 'November – February',
    lat: 18.9398,
    lng: 72.8355,
    image:
      'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Victorian Gothic spires, UNESCO Art Deco cinema promenades along Marine Drive, and harbor ferry crossings give Mumbai timeless coastal energy.',
    whyVisit:
      'Rare architectural heritage precinct paired with harbor islands, coastal promenades, and cosmopolitan Irani cafés.',
    highlights: [
      'CSMT UNESCO Gothic Station & Kala Ghoda',
      'Marine Drive Seafront Curve',
      'Elephanta Caves by Harbor Ferry',
    ],
    attractions: [
      {
        id: 'bom-csmt',
        name: 'Kala Ghoda Art Precinct & Horniman Circle',
        description:
          'Crescent of neo-classical colonnades, Jehangir Art Gallery spaces, and heritage bookshops.',
        whyWorthVisiting:
          'Walkable cultural heart linking Bombay’s Victorian Gothic spires with quiet shaded libraries.',
        duration: '2 hrs',
        location: 'Fort & Kala Ghoda, South Mumbai',
        lat: 18.928,
        lng: 72.832,
      },
      {
        id: 'bom-elephanta',
        name: 'Elephanta Island Rock-Cut Sanctuary',
        description:
          '5th-century basalt cave reliefs reached via a 60-minute open-water ferry from Apollo Bunder.',
        whyWorthVisiting:
          'Monumental monolithic Maheshmurti stone carvings surrounded by forested harbor hills.',
        duration: '4 hrs (incl. ferry)',
        location: 'Gharapuri Island, Mumbai Harbour',
        lat: 18.9633,
        lng: 72.9315,
      },
    ],
    activities: [
      {
        id: 'act-bom-1',
        title: 'Irani Café Bun Maska & South Mumbai Architecture Walk',
        category: 'Heritage & Culture',
        duration: '2.5 hrs',
        detail:
          'Trace Art Deco curves at Oval Maidan and finish with spiced Irani chai and brun maska.',
      },
      {
        id: 'act-bom-2',
        title: 'Twilight Marine Drive Promenade Stroll',
        category: 'Photography',
        duration: '1.5 hrs',
        detail:
          'Watch the Queen’s Necklace curve illuminate against dusk waves along Back Bay.',
      },
    ],
    travelTips: [
      'Pair Kala Ghoda, Horniman Circle, and Marine Drive into one continuous morning or sunset walk.',
      'Elephanta Caves remain closed on Mondays—check harbor ferry departures accordingly.',
    ],
    localFoodNotes:
      'Signature dishes include Bombay Parsi Berry Pulao, freshly fried Koli seafood, and street Vada Pav around Girgaon.',
  },
  {
    id: 'bhubaneswar',
    aliases: ['bhubaneswar', 'bbs', 'bbi', 'puri', 'konark'],
    name: 'Bhubaneswar',
    region: 'Odisha',
    location: 'Temple City, Khandagiri Caves & Coastal Golden Triangle',
    elevation: '45m • Mahanadi Delta Edge',
    weather: '24°C – 31°C Pleasant Breeze (Seasonal Estimate)',
    bestSeason: 'October – March',
    lat: 20.2961,
    lng: 85.8245,
    image:
      'https://images.unsplash.com/photo-1608958435020-e8a7109ba809?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Ancient Kalinga sandstone temple spires, 2nd-century BCE Jain rock-cut caves, and Raghurajpur artisan villages frame India’s eastern temple triangle.',
    whyVisit:
      'Exquisite sandstone carving heritage paired seamlessly with Konark’s Sun Temple and Puri’s coastline.',
    highlights: [
      'Mukteswara & Lingaraj Old Town Precinct',
      'Udayagiri & Khandagiri Jain Caves',
      'Dhauli Shanti Stupa & Day River',
    ],
    attractions: [
      {
        id: 'bbs-mukteswara',
        name: 'Mukteswara Sandstone Temple & Bindu Sagar',
        description:
          '10th-century Kalinga sandstone jewel renowned for its finely carved stone arch (Torana) beside a sacred lotus tank.',
        whyWorthVisiting:
          'Peaceful dawn heritage complex illustrating centuries of Kalinga architectural evolution.',
        duration: '1.5 – 2 hrs',
        location: 'Old Town, Bhubaneswar',
        lat: 20.2427,
        lng: 85.8404,
      },
      {
        id: 'bbs-udayagiri',
        name: 'Udayagiri & Khandagiri Rock Caves',
        description:
          'Twin forested sandstone hills housing 2nd-century BCE carved chambers with historic inscriptions.',
        whyWorthVisiting:
          'Sweeping hilltop views over the city paired with ancient rock reliefs.',
        duration: '2 hrs',
        location: 'Khandagiri Hills, Bhubaneswar',
        lat: 20.2633,
        lng: 85.7859,
      },
    ],
    activities: [
      {
        id: 'act-bbs-1',
        title: 'Old Town Sunrise Heritage Walk (Ekamra Kshetra)',
        category: 'Heritage & Culture',
        duration: '2.5 hrs',
        detail:
          'Guided morning trail linking Rajarani, Mukteswara, and Ananta Vasudeva courtyards.',
      },
      {
        id: 'act-bbs-2',
        title: 'Day Loop to Konark Sun Temple & Raghurajpur Craft Village',
        category: 'Cultural Experiences',
        duration: '5 hrs',
        detail:
          'Meet Pattachitra palm-leaf scroll artists before visiting Konark’s chariot wheel carvings by dusk.',
      },
    ],
    travelTips: [
      'Explore Old Town temples at dawn when soft golden light highlights red laterite and ochre sandstone carvings.',
    ],
    localFoodNotes:
      'Regional favorites include Dalma lentil-vegetable stew, Pakhala fermented rice, and freshly steamed Chhena Poda caramelized cottage cheese.',
  },
  {
    id: 'jamshedpur',
    aliases: ['jamshedpur', 'tatanagar', 'tata', 'dimna', 'dalma', 'jubilee park'],
    name: 'Jamshedpur',
    region: 'Jharkhand',
    location: 'Subarnarekha Valley, Dalma Foothills & Jubilee Park',
    elevation: '135m • Chota Nagpur Plateau',
    weather: '20°C – 30°C Pleasant Plateau Breeze (Seasonal Estimate)',
    bestSeason: 'October – March',
    lat: 22.8046,
    lng: 86.2029,
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Tree-lined boulevards, manicured Mughal-inspired gardens at Jubilee Park, and mist-draped Dalma Wildlife Sanctuary hills frame India’s cleanest planned steel city.',
    whyVisit:
      'Lush green avenues, tranquil Dimna Lake mornings, and forested Dalma ridge viewpoints just beyond the city.',
    highlights: [
      'Jubilee Park & Jayanti Sarovar Gardens',
      'Dimna Lake & Dalma Hills Horizon',
      'Dalma Wildlife Sanctuary Forest Trail',
    ],
    attractions: [
      {
        id: 'tata-dimna',
        name: 'Dimna Lake & Dalma Foothills',
        description:
          'Scenic artificial reservoir nestled at the base of the Dalma mountain range with calm waters and sunrise viewpoints.',
        whyWorthVisiting:
          'Quiet lakeside promenade surrounded by forested hills just 13 km from Tatanagar.',
        duration: '2 – 3 hrs',
        location: 'Dimna, Jamshedpur',
        lat: 22.8528,
        lng: 86.2654,
      },
      {
        id: 'tata-jubilee',
        name: 'Jubilee Park & Rose Garden',
        description:
          '200-acre landscaped urban sanctuary featuring illuminated fountains, botanical groves, and lakeside walking paths.',
        whyWorthVisiting:
          'Iconic green heart of Jamshedpur ideal for unhurried evening strolls.',
        duration: '1.5 – 2 hrs',
        location: 'Sakchi, Jamshedpur',
        lat: 22.8117,
        lng: 86.1889,
      },
      {
        id: 'tata-dalma',
        name: 'Dalma Wildlife Sanctuary Ridge',
        description:
          'Forested Chota Nagpur hill reserve overlooking the Subarnarekha basin, known for sal forests and panoramic valley lookouts.',
        whyWorthVisiting:
          'Crisp hilltop air, ancient Shiva temple crest, and sweeping views across southern Jharkhand.',
        duration: '3 – 4 hrs',
        location: 'Dalma Hills (20 km north)',
        lat: 22.8936,
        lng: 86.2156,
      },
    ],
    activities: [
      {
        id: 'act-tata-1',
        title: 'Sunrise Walk at Dimna Lake & Dalma Base',
        category: 'Nature',
        duration: '2.5 hrs',
        detail:
          'Catch golden hour reflections across the reservoir before exploring the forested foothills.',
      },
      {
        id: 'act-tata-2',
        title: 'Jubilee Park & Bistupur Evening Café Trail',
        category: 'Local Markets',
        duration: '2 hrs',
        detail:
          'Stroll through Jubilee Park’s gardens followed by classic bakeries and street snacks in Bistupur.',
      },
    ],
    travelTips: [
      'Visit Dimna Lake early morning or just before sunset for the clearest reflections of Dalma Hills.',
      'Tatanagar Junction (TATA) sits 15 minutes from Bistupur and Sakchi.',
    ],
    localFoodNotes:
      'Local favorites include Litti Chokha, Dhuska with ghugni, and classic Bistupur café sweets.',
  },
  {
    id: 'kolkata',
    aliases: ['kolkata', 'calcutta', 'howrah', 'hwh', 'koaa', 'sdah', 'ccu'],
    name: 'Kolkata',
    region: 'West Bengal',
    location: 'Hooghly Riverfront, Maidan & Heritage Precincts',
    elevation: '9m • Lower Gangetic Delta',
    weather: '22°C – 31°C Riverfront Breeze (Seasonal Estimate)',
    bestSeason: 'November – February',
    lat: 22.5726,
    lng: 88.3639,
    image:
      'https://images.unsplash.com/photo-1558431382-27e303142255?auto=format&fit=crop&w=1600&q=85',
    shortIntro:
      'Marble domes, century-old book lanes on College Street, and ferry crossings beneath the cantilevered Howrah Bridge give Kolkata an unmistakable cultural rhythm.',
    whyVisit:
      'Rich literary heritage, grand neo-classical riverfront architecture, and celebrated Bengali culinary traditions.',
    highlights: [
      'Victoria Memorial & Maidan Lawns',
      'Howrah Bridge & Prinsep Ghat Dusk Walk',
      'Kumartuli Artisan Lanes & College Street',
    ],
    attractions: [
      {
        id: 'ccu-victoria',
        name: 'Victoria Memorial & Maidan Gardens',
        description:
          'White Makrana marble monument surrounded by 64 acres of manicured gardens and reflecting pools.',
        whyWorthVisiting:
          'Iconic architectural centerpiece best experienced in soft morning or late-afternoon light.',
        duration: '2 hrs',
        location: 'Maidan, Kolkata',
        lat: 22.5448,
        lng: 88.3426,
      },
      {
        id: 'ccu-prinsep',
        name: 'Prinsep Ghat & Hooghly Riverfront',
        description:
          'Palladian riverside pavilion overlooking Vidyasagar Setu and traditional wooden boat moorings.',
        whyWorthVisiting:
          'Breezy sunset promenade along the Hooghly River.',
        duration: '1.5 – 2 hrs',
        location: 'Strand Road, Kolkata',
        lat: 22.5565,
        lng: 88.3312,
      },
    ],
    activities: [
      {
        id: 'act-ccu-1',
        title: 'North Kolkata Heritage & Coffee House Walk',
        category: 'Heritage & Culture',
        duration: '3 hrs',
        detail:
          'Explore marble mansions, Kumartuli clay studios, and Indian Coffee House on College Street.',
      },
    ],
    travelTips: [
      'Take a Hooghly river ferry from Babughat to Howrah for effortless traffic-free views of the bridge.',
    ],
    localFoodNotes:
      'Don’t miss warm Nolen Gur Rasgulla, Kolkata Kathi Rolls, Kosha Mangsho, and traditional Mishti Doi.',
  },
];

function resolveRegionalBackdrop(dest, idx, kind = 'attr') {
  const catText = `${(dest.categories || []).join(' ')} ${(dest.region || '')}`.toLowerCase();
  const isMountain =
    catText.includes('mountain') ||
    catText.includes('ladakh') ||
    catText.includes('kashmir') ||
    catText.includes('spiti') ||
    catText.includes('himachal') ||
    catText.includes('tawang') ||
    catText.includes('uttarakhand');
  const isCoast =
    catText.includes('beach') ||
    catText.includes('andaman') ||
    catText.includes('goa') ||
    catText.includes('alleppey');

  const mountainPool = [
    dest.image,
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80',
  ];
  const coastPool = [
    dest.image,
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80',
  ];
  const heritagePool = [
    dest.image,
    '/images/varanasi-ganga-aarti.webp',
    'https://images.unsplash.com/photo-1600100397608-f010f423b971?auto=format&fit=crop&w=1200&q=80',
  ];
  const naturePool = [
    dest.image,
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
  ];

  const pool = isMountain
    ? mountainPool
    : isCoast
    ? coastPool
    : catText.includes('heritage') || catText.includes('cultural')
    ? heritagePool
    : naturePool;

  const offset = kind === 'act' ? idx + 1 : idx;
  return pool[offset % pool.length] || dest.image;
}

function enrichCuratedDestination(dest) {
  const highlights = dest.highlights || [];
  const experiences = dest.experiences || [];

  const attractions = highlights.map((title, idx) => ({
    id: `${dest.id}-attr-${idx}`,
    name: title,
    description:
      experiences[idx] ||
      `One of ${dest.name}’s signature vantage points and local highlights.`,
    whyWorthVisiting: dest.description || `Defining scenic and cultural anchor in ${dest.region}.`,
    duration: idx === 0 ? '2 – 3 hrs (est.)' : '1.5 – 2.5 hrs (est.)',
    location: dest.location || `${dest.name}, ${dest.region}`,
    image: resolveRegionalBackdrop(dest, idx, 'attr'),
  }));

  const categories = ['Nature', 'Cultural Experiences', 'Adventure', 'Photography'];
  const activities = experiences.map((exp, idx) => ({
    id: `${dest.id}-exp-${idx}`,
    title: exp.split(' via ')[0],
    category: categories[idx % categories.length],
    duration: '2 – 3 hrs',
    detail: exp,
    image: resolveRegionalBackdrop(dest, idx, 'act'),
  }));

  return {
    ...dest,
    shortIntro: dest.about || dest.description,
    whyVisit: dest.description,
    attractions,
    activities,
    localFoodNotes: `Ask our AI Guide below for regional dining spots and specialty dishes around ${dest.name}.`,
  };
}

export const ALL_DESTINATION_GUIDES = [
  ...destinationsCollection.map(enrichCuratedDestination),
  ...SUPPLEMENTAL_DESTINATION_GUIDES,
];

/**
 * Resolve any user-typed destination string (e.g., "Manali", "Leh (IXL)", "Shimla (SML)")
 * to a curated Destination Guide entry, matching aliases cleanly.
 */
export function findDestinationGuide(query, fallbackCity = '') {
  const normalize = (s) =>
    String(s || '')
      .replace(/\([^)]*\)/g, '')
      .trim()
      .toLowerCase();

  const queries = [normalize(query), normalize(fallbackCity)].filter(Boolean);
  for (const q of queries) {
    // Exact or alias match first
    const exact = ALL_DESTINATION_GUIDES.find((g) => {
      const nameL = g.name.toLowerCase();
      const regionL = (g.region || '').toLowerCase();
      const aliasHit = (g.aliases || []).some((a) => q.includes(a.toLowerCase()) || a.toLowerCase().includes(q));
      return nameL === q || q.includes(nameL) || nameL.includes(q) || aliasHit || (regionL && q.includes(regionL));
    });
    if (exact) return exact;
  }
  return null;
}

/**
 * Compute inclusive trip day count from departure & optional return date.
 */
export function computeTripDays(departureDate, returnDate) {
  if (!departureDate || !returnDate) return 3;
  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 3;
  const diffDays = Math.round((end - start) / 86400000) + 1;
  if (diffDays < 1) return 1;
  return Math.min(10, diffDays);
}

/**
 * Build a balanced day-by-day itinerary outline scaled to `numDays`.
 */
export function buildSuggestedItinerary(guide, originCity, destinationLabel, numDays = 3) {
  const days = Math.max(1, Math.min(10, Number(numDays) || 3));
  const destName = guide?.name || destinationLabel || 'Destination';
  const attractions = guide?.attractions || [];
  const activities = guide?.activities || [];

  const result = [];
  for (let d = 1; d <= days; d += 1) {
    const items = [];
    if (d === 1) {
      result.theme = 'Arrival & Local Exploration';
      items.push({
        id: `d1-arr-${Date.now()}`,
        timeOfDay: 'Morning / Afternoon',
        title: `Arrival in ${destName}${originCity ? ` from ${originCity}` : ''} & Stay Check-in`,
        duration: '2 hrs (est.)',
        type: 'Arrival & Orientation',
      });
      if (attractions[0]) {
        items.push({
          id: `d1-attr-${Date.now()}-1`,
          timeOfDay: 'Late Afternoon',
          title: `Explore ${attractions[0].name}`,
          duration: attractions[0].duration || '2 hrs',
          type: 'Nearby Landmark',
        });
      }
      const marketOrFood =
        activities.find((a) => a.category === 'Local Markets' || a.category === 'Food') || activities[0];
      if (marketOrFood) {
        items.push({
          id: `d1-eve-${Date.now()}-2`,
          timeOfDay: 'Evening',
          title: marketOrFood.title,
          duration: marketOrFood.duration || '2 hrs',
          type: marketOrFood.category || 'Evening Exploration',
        });
      }
      result.push({ day: 1, title: `Day 1 — Arrival & Local Exploration`, items });
    } else if (d === days && days > 2) {
      items.push({
        id: `dfin-morn-${d}`,
        timeOfDay: 'Morning',
        title: `Sunrise walk, unhurried breakfast & artisan souvenirs in ${destName}`,
        duration: '2 hrs',
        type: 'Leisure & Wrap-up',
      });
      items.push({
        id: `dfin-dep-${d}`,
        timeOfDay: 'Afternoon',
        title: `Check-out & return corridor departure`,
        duration: 'Transfer',
        type: 'Departure',
      });
      result.push({ day: d, title: `Day ${d} — Slow Morning & Departure`, items });
    } else if (d === 2) {
      if (attractions[1]) {
        items.push({
          id: `d2-a1-${d}`,
          timeOfDay: 'Morning',
          title: `Visit ${attractions[1].name}`,
          duration: attractions[1].duration || '2.5 hrs',
          type: 'Sightseeing',
        });
      }
      if (attractions[2]) {
        items.push({
          id: `d2-a2-${d}`,
          timeOfDay: 'Afternoon',
          title: `Explore ${attractions[2].name}`,
          duration: attractions[2].duration || '2 hrs',
          type: 'Landmark Highlight',
        });
      }
      const cul = activities.find((a) => a.category === 'Food' || a.category === 'Heritage & Culture' || a.category === 'Cultural Experiences');
      if (cul) {
        items.push({
          id: `d2-eve-${d}`,
          timeOfDay: 'Evening',
          title: cul.title,
          duration: cul.duration || '2 hrs',
          type: cul.category,
        });
      }
      if (items.length === 0) {
        items.push({
          id: `d2-gen-${d}`,
          timeOfDay: 'Full Day',
          title: `Core landmarks & local cultural exploration in ${destName}`,
          duration: '4 – 5 hrs (est.)',
          type: 'Sightseeing',
        });
      }
      result.push({ day: 2, title: `Day 2 — Key Landmarks & Cultural Immersion`, items });
    } else {
      const actIdx = (d - 1) % Math.max(1, activities.length);
      const attrIdx = (d - 1) % Math.max(1, attractions.length);
      if (activities[actIdx]) {
        items.push({
          id: `dn-act-${d}`,
          timeOfDay: 'Morning',
          title: activities[actIdx].title,
          duration: activities[actIdx].duration || '3 hrs',
          type: activities[actIdx].category || 'Experience',
        });
      }
      if (attractions[attrIdx]) {
        items.push({
          id: `dn-attr-${d}`,
          timeOfDay: 'Afternoon',
          title: `Scenic exploration around ${attractions[attrIdx].name}`,
          duration: attractions[attrIdx].duration || '2 hrs',
          type: 'Nature & Discovery',
        });
      }
      items.push({
        id: `dn-rest-${d}`,
        timeOfDay: 'Evening',
        title: `Relaxed rest interval & local café / photography hour`,
        duration: '1.5 – 2 hrs',
        type: 'Rest & Leisure',
      });
      result.push({
        day: d,
        title:
          d === 3
            ? `Day 3 — Adventure, Nature & Leisure Balance`
            : `Day ${d} — Deeper Discovery & Hidden Corners`,
        items,
      });
    }
  }

  return result;
}
