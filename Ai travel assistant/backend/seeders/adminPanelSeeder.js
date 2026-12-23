const {
    Destination, Report, AdminNotification
} = require('../models');

const seedAdminPanelData = async () => {
    try {
        console.log('🌱 Checking Admin Panel datasets (Destinations)...');


        // 2. Seed Destinations
        const destinationSeeds = [
            {
                name: 'Varanasi',
                state: 'Uttar Pradesh',
                country: 'India',
                description: 'The spiritual capital of India, known for holy ghats along the sacred Ganges river and centuries-old temples.',
                image_url: '/images/varanasi-ganga-aarti.webp',
                popularity: 96,
                best_time_to_visit: 'October to March',
                estimated_budget: 8500,
                attractions: ['Dashashwamedh Ghat', 'Kashi Vishwanath Temple', 'Assi Ghat', 'Sarnath'],
                food_recommendations: ['Banarasi Paan', 'Kachori Sabzi', 'Malaiyo', 'Tamatar Chaat'],
                safety_info: 'Very safe for solo and group travelers. Watch personal belongings in crowded ghats.',
                local_transport: 'Auto rickshaws, e-rickshaws, and walking along ghat walkways.',
                tags: ['Historical', 'Spiritual', 'Culture', 'Budget'],
                status: 'active'
            },
            {
                name: 'Goa',
                state: 'Goa',
                country: 'India',
                description: 'World-renowned coastal haven famous for golden sand beaches, vibrant nightlife, Portuguese architecture, and fresh seafood.',
                image_url: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?q=80&w=1200',
                popularity: 98,
                best_time_to_visit: 'November to February',
                estimated_budget: 18000,
                attractions: ['Baga Beach', 'Fort Aguada', 'Dudhsagar Falls', 'Basilica of Bom Jesus'],
                food_recommendations: ['Goan Fish Curry', 'Bebinca', 'Pork Vindaloo', 'Prawn Balchao'],
                safety_info: 'Safe tourist destination with dedicated tourist police helpline.',
                local_transport: 'Scooter rentals, self-drive cars, local private taxis.',
                tags: ['Beach', 'Nightlife', 'Luxury', 'Adventure'],
                status: 'active'
            },
            {
                name: 'Manali',
                state: 'Himachal Pradesh',
                country: 'India',
                description: 'High-altitude Himalayan resort town nestled on the Beas River, famous for snow adventures, pine valleys, and backpacking.',
                image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=1200',
                popularity: 94,
                best_time_to_visit: 'October to June',
                estimated_budget: 12500,
                attractions: ['Solang Valley', 'Rohtang Pass', 'Hadimba Temple', 'Old Manali Cafe Street'],
                food_recommendations: ['Siddu', 'Trout Fish', 'Kullu Dham', 'Yak Cheese Pizzas'],
                safety_info: 'Check mountain weather forecasts and road permits for high passes.',
                local_transport: 'Local 4x4 cabs, rented motorbikes.',
                tags: ['Mountains', 'Adventure', 'Snow', 'Family'],
                status: 'active'
            },
            {
                name: 'Jaipur',
                state: 'Rajasthan',
                country: 'India',
                description: 'The Pink City of India, steeped in royal palaces, imposing hilltop forts, rich heritage bazaars, and vibrant Rajasthani arts.',
                image_url: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?q=80&w=1200',
                popularity: 92,
                best_time_to_visit: 'November to March',
                estimated_budget: 11000,
                attractions: ['Hawa Mahal', 'Amber Fort', 'City Palace', 'Jantar Mantar'],
                food_recommendations: ['Dal Baati Churma', 'Ghevar', 'Pyaaz Kachori', 'Laal Maas'],
                safety_info: 'High tourist safety index; negotiate fares beforehand or use rideshare apps.',
                local_transport: 'Metro, auto-rickshaws, Ola/Uber.',
                tags: ['Historical', 'Culture', 'Family', 'Budget'],
                status: 'active'
            },
            {
                name: 'Puri',
                state: 'Odisha',
                country: 'India',
                description: 'Coastal spiritual epicenter home to the magnificent Jagannath Temple, pristine Golden Beach, and rich Odissi craftsmanship.',
                image_url: 'https://images.unsplash.com/photo-1608958435020-e8a7109ba809?q=80&w=1200',
                popularity: 90,
                best_time_to_visit: 'October to March',
                estimated_budget: 7500,
                attractions: ['Shree Jagannath Temple', 'Golden Beach', 'Chilika Lake', 'Raghurajpur Crafts Village'],
                food_recommendations: ['Mahaprasad / Abadha', 'Khaja', 'Chhena Poda', 'Puri Fried Fish'],
                safety_info: 'Blue Flag certified beach with trained lifeguards.',
                local_transport: 'Auto rickshaws, town buses, seaside cycling.',
                tags: ['Spiritual', 'Beach', 'Culture', 'Budget'],
                status: 'active'
            },
            {
                name: 'Srinagar',
                state: 'Jammu & Kashmir',
                country: 'India',
                description: 'Summer capital of Kashmir famed for Dal & Nigeen Lakes, Mughal gardens, cedar houseboats, and saffron markets.',
                image_url: 'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?q=80&w=1400',
                popularity: 97,
                best_time_to_visit: 'April to October & Dec–Feb (Snow)',
                estimated_budget: 16000,
                attractions: ['Dal Lake', 'Mughal Gardens (Nishat & Shalimar)', 'Shankaracharya Temple', 'Nigeen Lake', 'Hazratbal Shrine'],
                food_recommendations: ['Kashmiri Wazwan', 'Kahwa Tea', 'Rogan Josh', 'Nadru Yakhni'],
                safety_info: 'Check winter highway conditions between Jammu/Banihal and Srinagar; carry warm layers.',
                local_transport: 'Shikara water launches, electric cabs, Srinagar Junction / Banihal rail links.',
                tags: ['Mountains', 'Culture', 'Alpine Lakes', 'Luxury'],
                status: 'active'
            },
            {
                name: 'Netarhat',
                state: 'Jharkhand',
                country: 'India',
                description: 'Queen of Chotanagpur Plateau known for pine-lined sunrise ridges, Magnolia Point sunsets, and Upper Ghaghri waterfalls.',
                image_url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1400',
                popularity: 86,
                best_time_to_visit: 'October to March',
                estimated_budget: 7500,
                attractions: ['Magnolia Sunset Point', 'Sunrise Point', 'Upper Ghaghri Falls', 'Lodh Falls', 'Netarhat Dam'],
                food_recommendations: ['Litti Chokha', 'Dhuska', 'Bamboo Shoot Curry', 'Rugra'],
                safety_info: 'Hill roads have sharp bends; travel during daylight hours from Ranchi.',
                local_transport: 'Ranchi Junction (RNC) railhead followed by private hill cab or JH state coach.',
                tags: ['Hill Station', 'Forest', 'Nature', 'Budget'],
                status: 'active'
            },
            {
                name: 'Pangong Lake',
                state: 'Ladakh',
                country: 'India',
                description: 'High-altitude endorheic alpine lake stretching across the Ladakh frontier at 4,225m with shifting cobalt hues.',
                image_url: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?q=80&w=1400',
                popularity: 95,
                best_time_to_visit: 'May to September',
                estimated_budget: 24000,
                attractions: ['Pangong Tso', 'Chang La Pass', 'Thiksey Monastery', 'Hemis Monastery'],
                food_recommendations: ['Thukpa', 'Momos', 'Butter Tea', 'Skyu'],
                safety_info: 'Acclimatize 36 hours in Leh before crossing Chang La (5,360m); Inner Line Permit required.',
                local_transport: 'Leh Airport (IXL) + licensed Ladakh SUV over Chang La.',
                tags: ['Mountains', 'Adventure', 'Alpine Lakes', 'High Altitude'],
                status: 'active'
            },
            {
                name: 'Spiti Valley',
                state: 'Himachal Pradesh',
                country: 'India',
                description: 'Trans-Himalayan cold desert valley dotted with millennial monasteries, fossil villages, and starlit passes.',
                image_url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=1400',
                popularity: 93,
                best_time_to_visit: 'May to October (Full Circuit) • Winter via Shimla–Kinnaur',
                estimated_budget: 18500,
                attractions: [
                    'Key Monastery',
                    'Chicham Bridge',
                    'Chandratal Lake',
                    'Dhankar Monastery',
                    'Langza, Hikkim & Komic',
                    'Tabo & Nako',
                    'Pin Valley'
                ],
                food_recommendations: ['Thukpa', 'Sea Buckthorn Tea', 'Tingmo', 'Chhurpi'],
                safety_info: 'Shimla–Kinnaur route (2–3 days, halts at Shimla/Narkanda & Kalpa/Nako) offers gradual acclimatization and winter access. Manali–Kunzum via Atal Tunnel, Batal & Gramphu is seasonal with unpaved rocky stretches, water crossings, sparse fuel/cell service, and late-Dec snow closures; cross in daylight and carry Inner Line Permits (foreign nationals near Tabo/Kaza).',
                local_transport: 'HRTC via Shimla/Reckong Peo (year-round) or seasonal Manali–Kaza (~₹1,200–₹1,750); air via Bhuntar (~250 km) or Shimla (~415 km).',
                tags: ['Mountains', 'Adventure', 'Monasteries', 'Offbeat'],
                status: 'active'
            },
            {
                name: 'Meghalaya',
                state: 'Meghalaya',
                country: 'India',
                description: 'Abode of clouds famous for living root bridges, limestone caves, and emerald canyon rivers in Sohra and Dawki.',
                image_url: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?q=80&w=1400',
                popularity: 91,
                best_time_to_visit: 'October to April',
                estimated_budget: 14000,
                attractions: ['Double Decker Living Root Bridge', 'Dawki Umngot River', 'Nohkalikai Falls', 'Mawlynnong', 'Laitlum Canyons'],
                food_recommendations: ['Jadoh', 'Dohneiiong', 'Tungrymbai', 'Pukhlein'],
                safety_info: 'Wear high-grip footwear on wet stone steps in Nongriat; check fog conditions on NH-6.',
                local_transport: 'Guwahati (GHY) rail/air hub + shared or private hill cab to Shillong.',
                tags: ['Nature', 'Waterfalls', 'Adventure', 'Eco'],
                status: 'active'
            },
            {
                name: 'Munnar',
                state: 'Kerala',
                country: 'India',
                description: 'Misty Western Ghats tea sanctuary carpeted with rolling emerald estates, shola forests, and Eravikulam peaks.',
                image_url: 'https://images.unsplash.com/photo-1593693411515-c20261bcad6e?q=80&w=1400',
                popularity: 91,
                best_time_to_visit: 'September to March',
                estimated_budget: 12000,
                attractions: ['Eravikulam National Park', 'Tea Museum', 'Top Station', 'Mattupetty Dam', 'Kolukkumalai'],
                food_recommendations: ['Appam with Stew', 'Kerala Parotta', 'Cardamom Chai', 'Malabar Biryani'],
                safety_info: 'Book Eravikulam entry slots ahead during peak season; avoid late-night ghat driving in mist.',
                local_transport: 'Ernakulam Junction (ERS) railhead + hill cab via Neriamangalam.',
                tags: ['Hill Station', 'Nature', 'Tea Estates', 'Family'],
                status: 'active'
            },
            {
                name: 'Alleppey',
                state: 'Kerala',
                country: 'India',
                description: 'Venice of the East, interwoven with palm-fringed backwater canals, Vembanad lagoons, and heritage paddy fields.',
                image_url: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=1400',
                popularity: 93,
                best_time_to_visit: 'October to March',
                estimated_budget: 13500,
                attractions: ['Vembanad Lake', 'Alappuzha Backwaters', 'Marari Beach', 'Kuttanad Canals'],
                food_recommendations: ['Karimeen Pollichathu', 'Puttu & Kadala', 'Toddy Shop Meals', 'Payasam'],
                safety_info: 'Choose licensed eco-certified houseboats; carry mosquito repellent for dusk canal cruises.',
                local_transport: 'Alappuzha (ALLP) coastal rail + KSWTD public water ferries & e-autos.',
                tags: ['Backwaters', 'Nature', 'Relaxation', 'Culture'],
                status: 'active'
            },
            {
                name: 'Udaipur',
                state: 'Rajasthan',
                country: 'India',
                description: 'City of Lakes framed by Aravalli hills, marble palaces on Lake Pichola, and atmospheric heritage havelis.',
                image_url: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?q=80&w=1400',
                popularity: 95,
                best_time_to_visit: 'October to March',
                estimated_budget: 14500,
                attractions: ['City Palace', 'Lake Pichola', 'Jag Mandir', 'Monsoon Palace', 'Bagore Ki Haveli'],
                food_recommendations: ['Dal Baati Churma', 'Mirchi Bada', 'Ghevar', 'Ker Sangri'],
                safety_info: 'Old City lanes around Lal Ghat are narrow; prefer electric autos or walking.',
                local_transport: 'Udaipur City (UDZ) railhead, auto-rickshaws, Lake Pichola boat ferries.',
                tags: ['Heritage', 'Lakes', 'Luxury', 'Culture'],
                status: 'active'
            },
            {
                name: 'Andaman Islands',
                state: 'Andaman & Nicobar Islands',
                country: 'India',
                description: 'Emerald Bay of Bengal archipelago renowned for Radhanagar white sands, coral reefs, and marine sanctuaries.',
                image_url: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?q=80&w=1400',
                popularity: 92,
                best_time_to_visit: 'November to April',
                estimated_budget: 26000,
                attractions: ['Radhanagar Beach', 'Elephant Beach', 'Cellular Jail', 'Ross Island', 'Neil Island'],
                food_recommendations: ['Grilled Reef Fish', 'Coconut Prawn Curry', 'Amritsari Kulcha (Port Blair)'],
                safety_info: 'Allow a 3+ hour buffer between Port Blair flight landing and inter-island catamaran boarding.',
                local_transport: 'Veer Savarkar Airport (IXZ) + Makruzz / Nautika high-speed catamarans.',
                tags: ['Beach', 'Islands', 'Marine', 'Adventure'],
                status: 'active'
            },
            {
                name: 'Coorg',
                state: 'Karnataka',
                country: 'India',
                description: 'Kodagu coffee highlands wrapped in mist, spice plantations, Abbey Falls, and sacred Kaveri headwaters.',
                image_url: 'https://images.unsplash.com/photo-1593693411515-c20261bcad6e?q=80&w=1400',
                popularity: 89,
                best_time_to_visit: 'October to March',
                estimated_budget: 11500,
                attractions: ['Abbey Falls', 'Raja Seat', 'Dubare Elephant Camp', 'Talakaveri', 'Namdroling Monastery'],
                food_recommendations: ['Pandi Curry', 'Kadambuttu', 'Noolputtu', 'Coorg Filter Coffee'],
                safety_info: 'Pack rain gear during post-monsoon mist; respect wildlife corridors near Nagarhole.',
                local_transport: 'Mysore Junction (MYS) railhead + KSRTC / private cab into Madikeri.',
                tags: ['Hill Station', 'Coffee Estates', 'Nature', 'Weekend'],
                status: 'active'
            },
            {
                name: 'Hampi',
                state: 'Karnataka',
                country: 'India',
                description: 'UNESCO boulder-strewn Vijayanagara empire ruins spanning Tungabhadra riverbanks and ancient stone bazaars.',
                image_url: 'https://images.unsplash.com/photo-1600100397608-f010f423b971?q=80&w=1400',
                popularity: 90,
                best_time_to_visit: 'November to February',
                estimated_budget: 9000,
                attractions: ['Vittala Temple & Stone Chariot', 'Virupaksha Temple', 'Matanga Hill', 'Lotus Mahal'],
                food_recommendations: ['Jolada Rotti', 'Bisi Bele Bath', 'Ragi Mudde', 'Mango Lassi'],
                safety_info: 'Carry sun protection and water while exploring open stone ruins; check coracle timings.',
                local_transport: 'Hospet Junction (HPT) railhead + bicycles, e-autos, and Tungabhadra coracles.',
                tags: ['Historical', 'UNESCO', 'Heritage', 'Backpacking'],
                status: 'active'
            },
            {
                name: 'Darjeeling',
                state: 'West Bengal',
                country: 'India',
                description: 'Himalayan ridge town overlooking Kanchenjunga, famed for heritage tea gardens and the UNESCO Toy Train.',
                image_url: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?q=80&w=1400',
                popularity: 91,
                best_time_to_visit: 'March to May & Oct–Dec',
                estimated_budget: 11000,
                attractions: ['Tiger Hill Sunrise', 'Batasia Loop', 'Darjeeling Himalayan Railway', 'Happy Valley Tea Estate'],
                food_recommendations: ['Darjeeling First Flush Tea', 'Thukpa', 'Shaphalay', 'Aloo Dum'],
                safety_info: 'Depart early for Tiger Hill; carry woolens year-round for crisp ridge evenings.',
                local_transport: 'New Jalpaiguri (NJP) railhead + DHR Toy Train or shared hill Sumo.',
                tags: ['Hill Station', 'Tea Estates', 'Heritage Rail', 'Family'],
                status: 'active'
            },
            {
                name: 'Valley of Flowers',
                state: 'Uttarakhand',
                country: 'India',
                description: 'UNESCO Garhwal alpine meadow blooming with hundreds of wild Himalayan flora species above Govindghat.',
                image_url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1400',
                popularity: 88,
                best_time_to_visit: 'July to September',
                estimated_budget: 13500,
                attractions: ['Valley of Flowers National Park', 'Hemkund Sahib', 'Ghangaria Base Camp', 'Badrinath'],
                food_recommendations: ['Garhwali Kafuli', 'Aloo Ke Gutke', 'Rajma Chawal', 'Hot Ginger Tea'],
                safety_info: 'Open strictly monsoon-summer; steep 13 km trek from Pulna requires waterproof boots.',
                local_transport: 'Dehradun (DDN) / Haridwar (HW) railhead + Joshimath road link + foot trail.',
                tags: ['Trekking', 'UNESCO', 'Nature', 'Adventure'],
                status: 'active'
            }
        ];

        for (const d of destinationSeeds) {
            await Destination.findOrCreate({
                where: { name: d.name },
                defaults: d
            });
        }

        // Clean up any legacy sample/fake reports or notifications so only real user data is shown
        await Report.destroy({
            where: {
                report_id: ['REP-10842', 'REP-10843', 'REP-10844', 'REP-10845']
            }
        }).catch(() => {});

        await AdminNotification.destroy({
            where: {
                title: [
                    'Critical Issue Reported on AI Routing',
                    'Indian Railways Master Schedule Synced',
                    'Multiple Failed Admin Login Attempts',
                    'High AI Model Query Volume'
                ]
            }
        }).catch(() => {});

        console.log('✅ Admin Panel destinations verified (sample user reports/notifications removed).');
    } catch (err) {
        console.error('⚠️ Admin seeder error:', err.message);
    }
};

module.exports = { seedAdminPanelData };
