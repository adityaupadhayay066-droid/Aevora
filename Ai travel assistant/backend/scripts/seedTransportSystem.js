'use strict';

const {
  sequelize,
  City,
  TransportOperator,
  TransportRoute,
  TransportService,
  TransportStop,
  TransportFare,
} = require('../models');

async function seedTransportSystem() {
  console.log('🌱 Seeding PostgreSQL Transport Search System (Delhi <-> Manali)...');

  const cityRecords = [
    { city_name: 'Delhi', state: 'Delhi', country: 'India', airport_code: 'DEL', railway_station_code: 'NDLS', latitude: 28.6139, longitude: 77.2090 },
    { city_name: 'Manali', state: 'Himachal Pradesh', country: 'India', airport_code: null, railway_station_code: null, latitude: 32.2432, longitude: 77.1892 },
    { city_name: 'Chandigarh', state: 'Chandigarh', country: 'India', airport_code: 'IXC', railway_station_code: 'CDG', latitude: 30.7333, longitude: 76.7794 },
    { city_name: 'Bilaspur', state: 'Himachal Pradesh', country: 'India', airport_code: null, railway_station_code: null, latitude: 31.3413, longitude: 76.7623 },
    { city_name: 'Mandi', state: 'Himachal Pradesh', country: 'India', airport_code: null, railway_station_code: null, latitude: 31.7087, longitude: 76.9320 },
    { city_name: 'Kullu', state: 'Himachal Pradesh', country: 'India', airport_code: null, railway_station_code: null, latitude: 31.9579, longitude: 77.1095 },
    { city_name: 'Bhuntar', state: 'Himachal Pradesh', country: 'India', airport_code: 'KUU', railway_station_code: null, latitude: 31.8812, longitude: 77.1520 },
  ];

  const citiesByName = {};
  for (const c of cityRecords) {
    let row = await City.findOne({
      where: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('city_name')),
        c.city_name.toLowerCase()
      ),
    });
    if (!row) {
      row = await City.create(c);
    } else {
      await row.update(c);
    }
    citiesByName[c.city_name] = row;
  }

  const operatorRecords = [
    { operator_name: 'HRTC (Himachal Road Transport)', transport_type: 'bus', logo_url: null, website: 'https://www.hrtchp.com', contact_details: { helpline: '1800-180-8185' } },
    { operator_name: 'Laxmi Holidays', transport_type: 'bus', logo_url: null, website: 'https://www.laxmiholidays.com', contact_details: { type: 'Private Volvo Operator' } },
    { operator_name: 'Zingbus', transport_type: 'bus', logo_url: null, website: 'https://www.zingbus.com', contact_details: { type: 'Intercity Sleeper & AC' } },
    { operator_name: 'Indian Railways', transport_type: 'train', logo_url: null, website: 'https://www.irctc.co.in', contact_details: { helpline: '139' } },
    { operator_name: 'Alliance Air', transport_type: 'flight', logo_url: null, website: 'https://www.allianceair.in', contact_details: { hub: 'DEL-KUU' } },
    { operator_name: 'Himalayan Cab Collective', transport_type: 'cab', logo_url: null, website: null, contact_details: { type: 'Intercity Private Taxi' } },
  ];

  const operatorsByKey = {};
  for (const op of operatorRecords) {
    let row = await TransportOperator.findOne({
      where: {
        operator_name: op.operator_name,
        transport_type: op.transport_type,
      },
    });
    if (!row) row = await TransportOperator.create(op);
    else await row.update(op);
    operatorsByKey[`${op.operator_name}::${op.transport_type}`] = row;
  }

  async function upsertRoute(originName, destName, distanceKm, estMinutes, routeType) {
    const origin_city_id = citiesByName[originName].id;
    const destination_city_id = citiesByName[destName].id;
    let row = await TransportRoute.findOne({ where: { origin_city_id, destination_city_id, route_type: routeType } });
    if (!row) {
      row = await TransportRoute.create({
        origin_city_id,
        destination_city_id,
        distance_km: distanceKm,
        estimated_duration_minutes: estMinutes,
        route_type: routeType,
        is_active: true,
      });
    }
    return row;
  }

  const delManDirect = await upsertRoute('Delhi', 'Manali', 540, 720, 'direct');
  const delManConn = await upsertRoute('Delhi', 'Manali', 545, 730, 'connecting');
  const delManAir = await upsertRoute('Delhi', 'Manali', 420, 210, 'multimodal');

  const manDelDirect = await upsertRoute('Manali', 'Delhi', 540, 720, 'direct');
  const manDelConn = await upsertRoute('Manali', 'Delhi', 545, 730, 'connecting');
  const manDelAir = await upsertRoute('Manali', 'Delhi', 420, 210, 'multimodal');

  const delChdDirect = await upsertRoute('Delhi', 'Chandigarh', 245, 210, 'direct');
  const chdManDirect = await upsertRoute('Chandigarh', 'Manali', 295, 480, 'direct');

  const forwardStops = [
    { stop_name: 'ISBT Kashmere Gate', stop_city: 'Delhi', arrival_time: null, departure_time: '19:30', stop_order: 1 },
    { stop_name: 'Sector 43 ISBT', stop_city: 'Chandigarh', arrival_time: '00:10', departure_time: '00:25', stop_order: 2 },
    { stop_name: 'Bilaspur Bus Stand', stop_city: 'Bilaspur', arrival_time: '02:50', departure_time: '03:00', stop_order: 3 },
    { stop_name: 'Mandi Bus Stand', stop_city: 'Mandi', arrival_time: '04:45', departure_time: '04:55', stop_order: 4 },
    { stop_name: 'Bhuntar Airport Chowk', stop_city: 'Bhuntar', arrival_time: '06:15', departure_time: '06:20', stop_order: 5 },
    { stop_name: 'Kullu ISBT', stop_city: 'Kullu', arrival_time: '06:35', departure_time: '06:40', stop_order: 6 },
    { stop_name: 'Manali Bus Stand', stop_city: 'Manali', arrival_time: '07:30', departure_time: null, stop_order: 7 },
  ];

  const reverseStops = [
    { stop_name: 'Manali Bus Stand', stop_city: 'Manali', arrival_time: null, departure_time: '18:30', stop_order: 1 },
    { stop_name: 'Kullu ISBT', stop_city: 'Kullu', arrival_time: '19:20', departure_time: '19:25', stop_order: 2 },
    { stop_name: 'Bhuntar Airport Chowk', stop_city: 'Bhuntar', arrival_time: '19:40', departure_time: '19:45', stop_order: 3 },
    { stop_name: 'Mandi Bus Stand', stop_city: 'Mandi', arrival_time: '21:10', departure_time: '21:20', stop_order: 4 },
    { stop_name: 'Bilaspur Bus Stand', stop_city: 'Bilaspur', arrival_time: '23:10', departure_time: '23:20', stop_order: 5 },
    { stop_name: 'Sector 43 ISBT', stop_city: 'Chandigarh', arrival_time: '01:55', departure_time: '02:10', stop_order: 6 },
    { stop_name: 'ISBT Kashmere Gate', stop_city: 'Delhi', arrival_time: '06:45', departure_time: null, stop_order: 7 },
  ];

  const servicesSpec = [
    // ─── DELHI -> MANALI ───
    {
      op: 'HRTC (Himachal Road Transport)::bus',
      route: delManDirect,
      service_name: 'HRTC Himsuta Volvo AC (Reference)',
      transport_type: 'bus',
      departure_location: 'ISBT Kashmere Gate, Delhi',
      arrival_location: 'Manali Bus Stand, Manali',
      departure_time: '19:30',
      arrival_time: '07:30',
      duration_minutes: 720,
      base_fare: 1650,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Sample reference policy — confirm live terms on HRTC portal',
      stops: forwardStops,
      fares: [
        { seat_class: 'Volvo AC Semi-Sleeper', base_price: 1571, taxes: 79, total_price: 1650 },
      ],
    },
    {
      op: 'Laxmi Holidays::bus',
      route: delManDirect,
      service_name: 'Laxmi Holidays Volvo 9600 AC (Reference)',
      transport_type: 'bus',
      departure_location: 'Majnu Ka Tilla, Delhi',
      arrival_location: 'Manali Private Volvo Stand',
      departure_time: '20:15',
      arrival_time: '08:15',
      duration_minutes: 720,
      base_fare: 1499,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Reference schedule — external operator confirmation required',
      stops: forwardStops,
      fares: [
        { seat_class: 'Volvo AC Seater', base_price: 1428, taxes: 71, total_price: 1499 },
      ],
    },
    {
      op: 'Zingbus::bus',
      route: delManDirect,
      service_name: 'Zingbus AC Sleeper (Reference)',
      transport_type: 'bus',
      departure_location: 'RK Ashram Marg, Delhi',
      arrival_location: 'Manali Bus Stand, Manali',
      departure_time: '21:00',
      arrival_time: '09:30',
      duration_minutes: 750,
      base_fare: 1349,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Reference schedule — external operator confirmation required',
      stops: forwardStops,
      fares: [
        { seat_class: 'AC Sleeper Berth', base_price: 1285, taxes: 64, total_price: 1349 },
      ],
    },
    {
      op: 'HRTC (Himachal Road Transport)::bus',
      route: delManDirect,
      service_name: 'HRTC Ordinary Express (Reference)',
      transport_type: 'bus',
      departure_location: 'ISBT Kashmere Gate, Delhi',
      arrival_location: 'Manali Bus Stand, Manali',
      departure_time: '17:00',
      arrival_time: '07:00',
      duration_minutes: 840,
      base_fare: 780,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Counter / HRTC portal terms apply',
      stops: forwardStops,
      fares: [
        { seat_class: 'Ordinary 3x2 Seater', base_price: 780, taxes: 0, total_price: 780 },
      ],
    },
    {
      op: 'Indian Railways::train',
      route: delManConn,
      service_name: 'Kalka Shatabdi + HRTC Volvo via Chandigarh (Reference)',
      transport_type: 'train',
      departure_location: 'New Delhi (NDLS)',
      arrival_location: 'Manali Bus Stand (via Chandigarh)',
      departure_time: '07:40',
      arrival_time: '19:50',
      duration_minutes: 730,
      base_fare: 1580,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Multi-leg rail + bus rules apply per segment',
      legs_metadata: [
        {
          legOrder: 1,
          mode: 'train',
          serviceName: 'Kalka Shatabdi Express (12005)',
          from: 'New Delhi (NDLS)',
          to: 'Chandigarh Jn (CDG)',
          departureTime: '07:40',
          arrivalTime: '11:05',
          durationMinutes: 205,
        },
        {
          legOrder: 2,
          mode: 'transfer',
          serviceName: 'Transfer CDG Railway Station -> ISBT Sector 43',
          from: 'Chandigarh Jn (CDG)',
          to: 'Sector 43 ISBT, Chandigarh',
          departureTime: '11:05',
          arrivalTime: '11:50',
          durationMinutes: 45,
        },
        {
          legOrder: 3,
          mode: 'bus',
          serviceName: 'HRTC / Private Volvo Coach',
          from: 'Sector 43 ISBT, Chandigarh',
          to: 'Manali Bus Stand',
          departureTime: '11:50',
          arrivalTime: '19:50',
          durationMinutes: 480,
        },
      ],
      stops: [
        { stop_name: 'New Delhi Railway Station (NDLS)', stop_city: 'Delhi', arrival_time: null, departure_time: '07:40', stop_order: 1 },
        { stop_name: 'Chandigarh Junction (CDG)', stop_city: 'Chandigarh', arrival_time: '11:05', departure_time: '11:50', stop_order: 2 },
        { stop_name: 'Bilaspur Bus Stand', stop_city: 'Bilaspur', arrival_time: '14:30', departure_time: '14:40', stop_order: 3 },
        { stop_name: 'Mandi Bus Stand', stop_city: 'Mandi', arrival_time: '16:30', departure_time: '16:40', stop_order: 4 },
        { stop_name: 'Kullu ISBT', stop_city: 'Kullu', arrival_time: '18:20', departure_time: '18:25', stop_order: 5 },
        { stop_name: 'Manali Bus Stand', stop_city: 'Manali', arrival_time: '19:50', departure_time: null, stop_order: 6 },
      ],
      fares: [
        { seat_class: 'CC Chair Car + Volvo AC', base_price: 1505, taxes: 75, total_price: 1580 },
      ],
    },
    {
      op: 'Himalayan Cab Collective::cab',
      route: delManDirect,
      service_name: 'Private Intercity Sedan / SUV Cab (Reference)',
      transport_type: 'cab',
      departure_location: 'Delhi NCR Doorstep Pickup',
      arrival_location: 'Manali Hotel Drop',
      departure_time: '06:00',
      arrival_time: '17:30',
      duration_minutes: 690,
      base_fare: 7800,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'enquiry_only',
      cancellation_policy: 'Enquiry-only estimated private charter',
      stops: forwardStops,
      fares: [
        { seat_class: 'Private Sedan (up to 4 Pax)', base_price: 7429, taxes: 371, total_price: 7800 },
        { seat_class: 'Private Innova SUV (up to 6 Pax)', base_price: 10000, taxes: 500, total_price: 10500 },
      ],
    },
    {
      op: 'Alliance Air::flight',
      route: delManAir,
      service_name: 'Delhi (DEL) -> Bhuntar (KUU) + Mountain Cab (Reference)',
      transport_type: 'flight',
      departure_location: 'Indira Gandhi Intl Airport (DEL)',
      arrival_location: 'Manali (via Bhuntar Airport KUU)',
      departure_time: '09:45',
      arrival_time: '13:15',
      duration_minutes: 210,
      base_fare: 6450,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Airline tariff + local taxi transfer rules apply',
      legs_metadata: [
        {
          legOrder: 1,
          mode: 'flight',
          serviceName: 'Regional Flight DEL -> KUU',
          from: 'Delhi (DEL)',
          to: 'Kullu-Manali Airport, Bhuntar (KUU)',
          departureTime: '09:45',
          arrivalTime: '11:15',
          durationMinutes: 90,
        },
        {
          legOrder: 2,
          mode: 'cab',
          serviceName: 'Bhuntar Airport -> Manali Valley Transfer',
          from: 'Bhuntar (KUU)',
          to: 'Manali Town',
          departureTime: '11:45',
          arrivalTime: '13:15',
          durationMinutes: 90,
        },
      ],
      stops: [
        { stop_name: 'Indira Gandhi Intl (DEL)', stop_city: 'Delhi', arrival_time: null, departure_time: '09:45', stop_order: 1 },
        { stop_name: 'Kullu-Manali Airport (KUU)', stop_city: 'Bhuntar', arrival_time: '11:15', departure_time: '11:45', stop_order: 2 },
        { stop_name: 'Kullu Valley', stop_city: 'Kullu', arrival_time: '12:05', departure_time: '12:10', stop_order: 3 },
        { stop_name: 'Manali Mall Road', stop_city: 'Manali', arrival_time: '13:15', departure_time: null, stop_order: 4 },
      ],
      fares: [
        { seat_class: 'Economy + Airport Cab', base_price: 5900, taxes: 550, total_price: 6450 },
      ],
    },

    // ─── MANALI -> DELHI (REVERSE) ───
    {
      op: 'HRTC (Himachal Road Transport)::bus',
      route: manDelDirect,
      service_name: 'HRTC Himsuta Volvo AC Return (Reference)',
      transport_type: 'bus',
      departure_location: 'Manali Bus Stand, Manali',
      arrival_location: 'ISBT Kashmere Gate, Delhi',
      departure_time: '18:30',
      arrival_time: '06:45',
      duration_minutes: 735,
      base_fare: 1650,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Sample reference policy — confirm live terms on HRTC portal',
      stops: reverseStops,
      fares: [{ seat_class: 'Volvo AC Semi-Sleeper', base_price: 1571, taxes: 79, total_price: 1650 }],
    },
    {
      op: 'Laxmi Holidays::bus',
      route: manDelDirect,
      service_name: 'Laxmi Holidays Volvo AC Return (Reference)',
      transport_type: 'bus',
      departure_location: 'Manali Private Volvo Stand',
      arrival_location: 'Majnu Ka Tilla, Delhi',
      departure_time: '19:30',
      arrival_time: '07:45',
      duration_minutes: 735,
      base_fare: 1499,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Reference schedule — external operator confirmation required',
      stops: reverseStops,
      fares: [{ seat_class: 'Volvo AC Seater', base_price: 1428, taxes: 71, total_price: 1499 }],
    },
    {
      op: 'Zingbus::bus',
      route: manDelDirect,
      service_name: 'Zingbus AC Sleeper Return (Reference)',
      transport_type: 'bus',
      departure_location: 'Manali Bus Stand, Manali',
      arrival_location: 'RK Ashram Marg, Delhi',
      departure_time: '20:00',
      arrival_time: '08:30',
      duration_minutes: 750,
      base_fare: 1349,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Reference schedule — external operator confirmation required',
      stops: reverseStops,
      fares: [{ seat_class: 'AC Sleeper Berth', base_price: 1285, taxes: 64, total_price: 1349 }],
    },
    {
      op: 'HRTC (Himachal Road Transport)::bus',
      route: manDelDirect,
      service_name: 'HRTC Ordinary Express Return (Reference)',
      transport_type: 'bus',
      departure_location: 'Manali Bus Stand, Manali',
      arrival_location: 'ISBT Kashmere Gate, Delhi',
      departure_time: '16:30',
      arrival_time: '06:30',
      duration_minutes: 840,
      base_fare: 780,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Counter / HRTC portal terms apply',
      stops: reverseStops,
      fares: [{ seat_class: 'Ordinary 3x2 Seater', base_price: 780, taxes: 0, total_price: 780 }],
    },
    {
      op: 'Indian Railways::train',
      route: manDelConn,
      service_name: 'HRTC Volvo + Kalka Shatabdi via Chandigarh (Reference)',
      transport_type: 'train',
      departure_location: 'Manali Bus Stand',
      arrival_location: 'New Delhi (NDLS) (via Chandigarh)',
      departure_time: '09:00',
      arrival_time: '21:55',
      duration_minutes: 775,
      base_fare: 1580,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Multi-leg bus + rail rules apply per segment',
      legs_metadata: [
        {
          legOrder: 1,
          mode: 'bus',
          serviceName: 'HRTC Volvo Coach',
          from: 'Manali Bus Stand',
          to: 'Sector 43 ISBT, Chandigarh',
          departureTime: '09:00',
          arrivalTime: '17:00',
          durationMinutes: 480,
        },
        {
          legOrder: 2,
          mode: 'transfer',
          serviceName: 'Transfer ISBT Sector 43 -> Chandigarh Jn (CDG)',
          from: 'Sector 43 ISBT, Chandigarh',
          to: 'Chandigarh Jn (CDG)',
          departureTime: '17:00',
          arrivalTime: '18:23',
          durationMinutes: 83,
        },
        {
          legOrder: 3,
          mode: 'train',
          serviceName: 'Kalka Shatabdi Express (12006)',
          from: 'Chandigarh Jn (CDG)',
          to: 'New Delhi (NDLS)',
          departureTime: '18:23',
          arrivalTime: '21:55',
          durationMinutes: 212,
        },
      ],
      stops: reverseStops,
      fares: [{ seat_class: 'Volvo AC + CC Chair Car', base_price: 1505, taxes: 75, total_price: 1580 }],
    },
    {
      op: 'Himalayan Cab Collective::cab',
      route: manDelDirect,
      service_name: 'Private Return Sedan / SUV Cab (Reference)',
      transport_type: 'cab',
      departure_location: 'Manali Hotel Pickup',
      arrival_location: 'Delhi NCR Drop',
      departure_time: '07:00',
      arrival_time: '18:30',
      duration_minutes: 690,
      base_fare: 7800,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'enquiry_only',
      cancellation_policy: 'Enquiry-only estimated private charter',
      stops: reverseStops,
      fares: [{ seat_class: 'Private Sedan (up to 4 Pax)', base_price: 7429, taxes: 371, total_price: 7800 }],
    },
    {
      op: 'Alliance Air::flight',
      route: manDelAir,
      service_name: 'Bhuntar Cab + Flight (KUU -> DEL) (Reference)',
      transport_type: 'flight',
      departure_location: 'Manali (via Bhuntar Airport KUU)',
      arrival_location: 'Indira Gandhi Intl Airport (DEL)',
      departure_time: '10:00',
      arrival_time: '13:15',
      duration_minutes: 195,
      base_fare: 6450,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'Airline tariff + local taxi transfer rules apply',
      stops: [
        { stop_name: 'Manali Mall Road', stop_city: 'Manali', arrival_time: null, departure_time: '10:00', stop_order: 1 },
        { stop_name: 'Kullu-Manali Airport (KUU)', stop_city: 'Bhuntar', arrival_time: '11:30', departure_time: '11:45', stop_order: 2 },
        { stop_name: 'Indira Gandhi Intl (DEL)', stop_city: 'Delhi', arrival_time: '13:15', departure_time: null, stop_order: 3 },
      ],
      fares: [{ seat_class: 'Airport Cab + Economy', base_price: 5900, taxes: 550, total_price: 6450 }],
    },

    // ─── DELHI -> CHANDIGARH ───
    {
      op: 'Indian Railways::train',
      route: delChdDirect,
      service_name: 'Kalka Shatabdi Express (12005) (Reference)',
      transport_type: 'train',
      departure_location: 'New Delhi (NDLS)',
      arrival_location: 'Chandigarh Jn (CDG)',
      departure_time: '07:40',
      arrival_time: '11:05',
      duration_minutes: 205,
      base_fare: 720,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'IRCTC cancellation rules apply',
      stops: [
        { stop_name: 'New Delhi (NDLS)', stop_city: 'Delhi', arrival_time: null, departure_time: '07:40', stop_order: 1 },
        { stop_name: 'Chandigarh Jn (CDG)', stop_city: 'Chandigarh', arrival_time: '11:05', departure_time: null, stop_order: 2 },
      ],
      fares: [
        { seat_class: 'AC Chair Car (CC)', base_price: 686, taxes: 34, total_price: 720 },
        { seat_class: 'Executive Chair (EC)', base_price: 1350, taxes: 68, total_price: 1418 },
      ],
    },
    {
      op: 'HRTC (Himachal Road Transport)::bus',
      route: delChdDirect,
      service_name: 'HRTC Volvo AC Express Delhi-Chandigarh (Reference)',
      transport_type: 'bus',
      departure_location: 'ISBT Kashmere Gate, Delhi',
      arrival_location: 'Sector 43 ISBT, Chandigarh',
      departure_time: '06:30',
      arrival_time: '11:00',
      duration_minutes: 270,
      base_fare: 650,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'HRTC standard refund terms apply',
      stops: [
        { stop_name: 'ISBT Kashmere Gate', stop_city: 'Delhi', arrival_time: null, departure_time: '06:30', stop_order: 1 },
        { stop_name: 'Sector 43 ISBT', stop_city: 'Chandigarh', arrival_time: '11:00', departure_time: null, stop_order: 2 },
      ],
      fares: [{ seat_class: 'Volvo AC Semi-Sleeper', base_price: 619, taxes: 31, total_price: 650 }],
    },

    // ─── CHANDIGARH -> MANALI ───
    {
      op: 'HRTC (Himachal Road Transport)::bus',
      route: chdManDirect,
      service_name: 'HRTC Himsuta Volvo Chandigarh-Manali (Reference)',
      transport_type: 'bus',
      departure_location: 'Sector 43 ISBT, Chandigarh',
      arrival_location: 'Manali Bus Stand, Manali',
      departure_time: '11:50',
      arrival_time: '19:50',
      duration_minutes: 480,
      base_fare: 950,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'sample_reference',
      cancellation_policy: 'HRTC standard refund terms apply',
      stops: forwardStops.slice(1).map((st, idx) => ({ ...st, stop_order: idx + 1 })),
      fares: [{ seat_class: 'Volvo AC Semi-Sleeper', base_price: 905, taxes: 45, total_price: 950 }],
    },
    {
      op: 'Himalayan Cab Collective::cab',
      route: chdManDirect,
      service_name: 'Chandigarh to Manali Private Cab (Reference)',
      transport_type: 'cab',
      departure_location: 'Chandigarh Airport / Railway Station',
      arrival_location: 'Manali Hotel Drop',
      departure_time: '08:00',
      arrival_time: '15:30',
      duration_minutes: 450,
      base_fare: 4800,
      available_seats: null,
      data_source: 'reference_sample',
      verification_status: 'enquiry_only',
      cancellation_policy: 'Estimated private valley transfer',
      stops: forwardStops.slice(1).map((st, idx) => ({ ...st, stop_order: idx + 1 })),
      fares: [{ seat_class: 'Private Sedan (up to 4 Pax)', base_price: 4571, taxes: 229, total_price: 4800 }],
    },
  ];

  function toMinutes(hhmm) {
    const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function formatMinutes(total) {
    const wrapped = ((total % 1440) + 1440) % 1440;
    const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
    const m = String(wrapped % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  function buildServiceStops(templateStops, serviceDepTime, serviceArrTime, serviceDurMin) {
    if (!Array.isArray(templateStops) || templateStops.length === 0) return [];
    const baseDep = toMinutes(serviceDepTime);
    const tplStart = toMinutes(templateStops[0].departure_time || templateStops[0].arrival_time);
    const tplEnd = toMinutes(templateStops[templateStops.length - 1].arrival_time || templateStops[templateStops.length - 1].departure_time);
    if (baseDep === null || tplStart === null || tplEnd === null) return templateStops;

    const tplSpan = ((tplEnd - tplStart) + 1440) % 1440 || 1;
    const scale = (Number(serviceDurMin) || tplSpan) / tplSpan;

    return templateStops.map((st, idx) => {
      if (idx === 0) {
        return { ...st, arrival_time: null, departure_time: serviceDepTime };
      }
      if (idx === templateStops.length - 1) {
        return { ...st, arrival_time: serviceArrTime, departure_time: null };
      }
      const stArr = toMinutes(st.arrival_time);
      const stDep = toMinutes(st.departure_time);
      const arrOffset = stArr !== null ? Math.round((((stArr - tplStart) + 1440) % 1440) * scale) : null;
      const depOffset = stDep !== null ? Math.round((((stDep - tplStart) + 1440) % 1440) * scale) : null;
      return {
        ...st,
        arrival_time: arrOffset !== null ? formatMinutes(baseDep + arrOffset) : st.arrival_time,
        departure_time: depOffset !== null ? formatMinutes(baseDep + depOffset) : st.departure_time,
      };
    });
  }

  for (const s of servicesSpec) {
    const operator = operatorsByKey[s.op];
    let svc = await TransportService.findOne({
      where: {
        operator_id: operator.id,
        route_id: s.route.id,
        service_name: s.service_name,
      },
    });
    const payload = {
      operator_id: operator.id,
      route_id: s.route.id,
      service_name: s.service_name,
      transport_type: s.transport_type,
      departure_location: s.departure_location,
      arrival_location: s.arrival_location,
      departure_time: s.departure_time,
      arrival_time: s.arrival_time,
      duration_minutes: s.duration_minutes,
      base_fare: s.base_fare,
      available_seats: s.available_seats,
      travel_date: null,
      is_active: true,
      data_source: s.data_source,
      verification_status: s.verification_status,
      cancellation_policy: s.cancellation_policy,
      legs_metadata: s.legs_metadata || null,
      last_verified_at: new Date(),
    };
    if (!svc) svc = await TransportService.create(payload);
    else await svc.update(payload);

    await TransportStop.destroy({ where: { service_id: svc.id } });
    const computedStops = buildServiceStops(s.stops, s.departure_time, s.arrival_time, s.duration_minutes);
    for (const st of computedStops) {
      await TransportStop.create({ ...st, service_id: svc.id });
    }

    await TransportFare.destroy({ where: { service_id: svc.id } });
    for (const fr of s.fares || []) {
      await TransportFare.create({ ...fr, service_id: svc.id, currency: 'INR', updated_at: new Date() });
    }
  }

  console.log(`✅ Seeded ${cityRecords.length} cities, ${operatorRecords.length} operators, and ${servicesSpec.length} Delhi <-> Manali transport services.`);
}

if (require.main === module) {
  seedTransportSystem()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Transport seeding failed:', err);
      process.exit(1);
    });
}

module.exports = { seedTransportSystem };
