const { FavoriteRoute, UserLoyalty, SecurityAlert, Announcement, Booking, Coupon } = require('../models');
const { Op } = require('sequelize');
const crypto = require('crypto');

/**
 * Fetch favorited routes for bookmarked list
 */
const getFavorites = async (req, res) => {
  try {
    const favorites = await FavoriteRoute.findAll({
      where: { user_id: req.user.id },
      order: [['created_at', 'DESC']]
    });
    res.json(favorites);
  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({ message: 'Failed to retrieve saved routes' });
  }
};

/**
 * Bookmark a new station route pair
 */
const createFavorite = async (req, res) => {
  const { source_code, dest_code, source_name, dest_name } = req.body;
  try {
    if (!source_code || !dest_code || !source_name || !dest_name) {
      return res.status(400).json({ message: 'Station codes and names are required.' });
    }

    const existing = await FavoriteRoute.findOne({
      where: { user_id: req.user.id, source_code, dest_code }
    });

    if (existing) {
      return res.status(400).json({ message: 'Route already favorited.' });
    }

    const favorite = await FavoriteRoute.create({
      user_id: req.user.id,
      source_code,
      dest_code,
      source_name,
      dest_name
    });

    res.status(201).json({ message: 'Route favorited successfully!', favorite });
  } catch (error) {
    console.error('Create favorite error:', error);
    res.status(500).json({ message: 'Failed to save favorite route' });
  }
};

/**
 * Remove a favorited route
 */
const deleteFavorite = async (req, res) => {
  const { id } = req.params;
  try {
    const favorite = await FavoriteRoute.findOne({
      where: { id, user_id: req.user.id }
    });

    if (!favorite) {
      return res.status(404).json({ message: 'Saved route not found.' });
    }

    await favorite.destroy();
    res.json({ message: 'Route removed from bookmarks.' });
  } catch (error) {
    console.error('Delete favorite error:', error);
    res.status(500).json({ message: 'Failed to remove favorite route' });
  }
};

/**
 * Fetch and sync user loyalty points/levels
 */
const getRewards = async (req, res) => {
  try {
    let loyalty = await UserLoyalty.findOne({ where: { user_id: req.user.id } });

    if (!loyalty) {
      const randomCode = 'TIQ-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      loyalty = await UserLoyalty.create({
        user_id: req.user.id,
        referral_code: randomCode,
        rewards_points: 250,
        level: 'Bronze Explorer'
      });
    }

    res.json(loyalty);
  } catch (error) {
    console.error('Get rewards error:', error);
    res.status(500).json({ message: 'Failed to retrieve loyalty profile' });
  }
};

/**
 * Fetch authentic DB-driven notifications derived from the user's SecurityAlerts,
 * active Announcements, and pending Booking payment holds.
 */
const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const [secAlerts, announcements, pendingBookings] = await Promise.all([
      SecurityAlert.findAll({
        where: { user_id: userId },
        order: [['created_at', 'DESC']],
        limit: 12
      }).catch(() => []),
      Announcement.findAll({
        where: { active: true },
        order: [['created_at', 'DESC']],
        limit: 5
      }).catch(() => []),
      Booking.findAll({
        where: { user_id: userId, booking_status: 'Pending', payment_status: 'Unpaid' },
        order: [['booking_date', 'DESC']],
        limit: 5
      }).catch(() => []),
    ]);

    const notifications = [
      ...pendingBookings.map((b) => ({
        id: `bk-${b.id}`,
        type: 'payment',
        title: `Pending Payment Hold (${b.booking_reference || b.id})`,
        message: `${b.source_station_code || 'Origin'} → ${b.destination_station_code || 'Dest'} (${b.train_number || b.transport_type}) awaits payment completion.`,
        timestamp: b.booking_date || new Date(),
        unread: true,
        actionUrl: `/dashboard/bookings/${b.id}`
      })),
      ...secAlerts.map((a) => ({
        id: `sec-${a.id}`,
        alertId: a.id,
        type: a.alert_type === 'SOS_DISPATCHED' ? 'sos' : 'security',
        title: (a.alert_type || 'SECURITY_ALERT').replace(/_/g, ' '),
        message: a.description,
        timestamp: a.created_at,
        unread: !a.resolved,
        actionUrl: '/dashboard/security'
      })),
      ...announcements.map((ann) => ({
        id: `ann-${ann.id}`,
        type: ann.type || 'info',
        title: ann.title,
        message: ann.message,
        timestamp: ann.created_at,
        unread: false,
        actionUrl: '/dashboard'
      })),
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json(notifications);
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ message: 'Failed to fetch notifications' });
  }
};

/**
 * Resolve/mark user security-backed notification as read
 */
const markNotificationRead = async (req, res) => {
  try {
    const rawId = String(req.params.id || '');
    const numericId = rawId.startsWith('sec-') ? rawId.slice(4) : rawId;
    const alert = await SecurityAlert.findOne({
      where: { id: numericId, user_id: req.user.id }
    });
    if (!alert) {
      return res.json({ success: true, message: 'Notification acknowledged.' });
    }
    await alert.update({ resolved: true, resolved_at: new Date() });
    return res.json({ success: true, message: 'Notification marked as resolved.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notification.' });
  }
};

/**
 * Fetch active public promotions/coupons from PostgreSQL Coupon table
 */
const getActiveCoupons = async (req, res) => {
  try {
    const now = new Date();
    const coupons = await Coupon.findAll({
      where: {
        is_active: true,
        [Op.or]: [
          { expires_at: null },
          { expires_at: { [Op.gt]: now } }
        ]
      },
      order: [['discount_percentage', 'DESC']]
    });
    res.json({ success: true, coupons });
  } catch (error) {
    console.error('Get active coupons error:', error);
    res.status(500).json({ message: 'Failed to load coupons.' });
  }
};

/**
 * Station weather advisor
 */
const getWeather = async (req, res) => {
  const { stationCode } = req.query;
  try {
    const weatherPool = [
      { temp: '28°C', condition: 'Thunderstorm', advisory: '⚠️ Heavy rain alerts. Expect minor platform changes.' },
      { temp: '32°C', condition: 'Cloudy', advisory: '🌤️ High humidity. Perfect travel conditions.' },
      { temp: '35°C', condition: 'Sunny', advisory: '☀️ Clear skies. Stay hydrated!' },
      { temp: '24°C', condition: 'Showers', advisory: '🌧️ Intermittent rain. Possible localized delays.' }
    ];

    const codeSum = (stationCode || 'NDLS').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const mockWeather = weatherPool[codeSum % weatherPool.length];

    res.json({
      station: stationCode || 'NDLS',
      ...mockWeather,
      forecast: [
        { day: 'Tomorrow', temp: mockWeather.temp, cond: mockWeather.condition },
        { day: 'Day 3', temp: '29°C', cond: 'Cloudy' },
        { day: 'Day 4', temp: '31°C', cond: 'Sunny' }
      ]
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve weather reports' });
  }
};

module.exports = {
  getFavorites,
  createFavorite,
  deleteFavorite,
  getRewards,
  getNotifications,
  markNotificationRead,
  getActiveCoupons,
  getWeather
};
