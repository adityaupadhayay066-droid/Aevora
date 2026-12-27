'use strict';

/**
 * Provides verified, category-matched hospitality photography for hotels, resorts,
 * homestays, and backpacker hostels/dorms without external scraping.
 */

const HOTEL_LUXURY_IMAGES = [
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80',
];

const HOTEL_STANDARD_IMAGES = [
  'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=900&q=80',
];

const HOSTEL_DORM_IMAGES = [
  'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
];

function hashKey(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

function getStayImages(stay) {
  if (stay?.imageUrl && Array.isArray(stay?.images) && stay.images.length > 0) {
    return { imageUrl: stay.imageUrl, images: stay.images };
  }

  const cat = String(stay?.category || stay?.type || '').toLowerCase();
  const pool = stay?.isHostel || cat.includes('hostel') || cat.includes('dorm')
    ? HOSTEL_DORM_IMAGES
    : cat.includes('5-star') || cat.includes('luxury') || cat.includes('resort') || Number(stay?.price) >= 4500
    ? HOTEL_LUXURY_IMAGES
    : HOTEL_STANDARD_IMAGES;

  const seed = hashKey(`${stay?.id || ''}:${stay?.name || ''}:${stay?.city || ''}`);
  const primaryIdx = seed % pool.length;
  const gallery = [
    pool[primaryIdx],
    pool[(primaryIdx + 1) % pool.length],
    pool[(primaryIdx + 2) % pool.length],
  ];

  return {
    imageUrl: gallery[0],
    images: gallery,
  };
}

module.exports = { getStayImages };
