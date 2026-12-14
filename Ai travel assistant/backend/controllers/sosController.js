const { SosAlert, SecurityAlert, User } = require('../models');
const { sendEmail } = require('../services/emailService');
const parser = require('ua-parser-js');

exports.triggerSOS = async (req, res) => {
    try {
        const { location } = req.body;
        const user = await User.findByPk(req.user.id);
        
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const ua = parser(req.headers['user-agent']);
        const deviceString = `${ua.browser.name || 'Unknown Browser'} on ${ua.os.name || 'Unknown OS'}`;
        
        const alert = await SosAlert.create({
            user_id: user.id,
            user_name: user.name,
            email: user.email,
            location: location || 'Location unavailable',
            device: deviceString,
            status: 'active'
        });

        // Send Email (non-blocking)
        sendEmail({
            to: user.email,
            subject: '🚨 Emergency SOS Alert - AEVORA',
            text: `Emergency assistance requested.\n\nUser Name: ${user.name}\nEmail: ${user.email}\nDate: ${new Date().toLocaleDateString()}\nTime: ${new Date().toLocaleTimeString()}\nLocation: ${location || 'Unavailable'}\nDevice: ${deviceString}\n\nReference ID: ${alert.id}`
        }).then(res => {
            if (res.success && !res.simulated) {
                console.log(`[SOS] Emergency email sent for Alert #${alert.id}`);
            }
        }).catch(mailErr => {
            console.warn('[SOS] Failed to send email:', mailErr.message);
        });

        res.status(201).json({
            message: 'Emergency Alert Sent Successfully',
            alertId: alert.id,
            timestamp: alert.timestamp
        });
    } catch (error) {
        console.error('Error triggering SOS:', error);
        res.status(500).json({ message: 'Server Error triggering SOS' });
    }
};

function normalizeLegacySosAlert(a) {
    const plain = a.toJSON ? a.toJSON() : a;
    return {
        ...plain,
        source_table: 'sos_alerts',
        passenger_name: plain.user_name || null,
        passenger_email: plain.email || null,
        emergency_type: plain.emergency_type || 'SOS Dispatch',
        issue: plain.issue || plain.note || plain.emergency_type || 'SOS Dispatch',
        note: plain.note || null,
        train_name: plain.train_name || null,
        train_number: plain.train_number || null,
        berth_seat_number: plain.berth_seat_number || null,
        location_name: plain.location || 'Location unavailable',
        timestamp: plain.timestamp || plain.created_at,
        created_at: plain.created_at || plain.timestamp
    };
}

function normalizeSecuritySosAlert(a) {
    const plain = a.toJSON ? a.toJSON() : a;
    let details = plain.details || {};
    if (typeof details === 'string') {
        try {
            details = JSON.parse(details);
        } catch {
            details = {};
        }
    }
    const passengerName = details.passenger_name || plain.User?.name || null;
    const passengerEmail = details.passenger_email || plain.User?.email || null;
    const emergencyType = details.emergency_type || 'SOS Dispatch';
    const note = details.note || details.issue || null;
    const issue = details.issue || details.note || emergencyType;
    const locationName = details.location_name || plain.location || 'Location unavailable';
    const timestamp = plain.created_at || plain.updated_at;

    return {
        id: `sec-${plain.id}`,
        security_alert_id: plain.id,
        source_table: 'security_alerts',
        user_id: plain.user_id,
        User: plain.User || (passengerEmail ? { name: passengerName, email: passengerEmail } : null),
        user_name: passengerName || 'Guest Passenger',
        email: passengerEmail,
        passenger_name: passengerName,
        passenger_email: passengerEmail,
        passenger_phone: details.passenger_phone || null,
        emergency_type: emergencyType,
        issue,
        note,
        train_name: details.train_name || null,
        train_number: details.train_number || null,
        berth_seat_number: details.berth_seat_number || null,
        booking_reference: details.booking_reference || null,
        location: locationName,
        location_name: locationName,
        latitude: details.latitude ?? null,
        longitude: details.longitude ?? null,
        maps_link: details.maps_link || null,
        details,
        status: plain.resolved ? 'resolved' : 'active',
        timestamp,
        created_at: timestamp
    };
}

exports.getAlerts = async (req, res) => {
    try {
        if (!req.user || (req.user.role !== 'admin' && !req.user.admin_role)) {
            return res.status(403).json({ message: 'Forbidden: Administrator privileges required to access emergency alerts.' });
        }
        const [legacyAlerts, securitySosAlerts] = await Promise.all([
            SosAlert.findAll({
                order: [['timestamp', 'DESC']],
                limit: 100
            }),
            SecurityAlert
                ? SecurityAlert.findAll({
                      where: { alert_type: 'SOS_DISPATCHED' },
                      include: [{ model: User, attributes: ['id', 'name', 'email'], required: false }],
                      order: [['created_at', 'DESC']],
                      limit: 100
                  })
                : Promise.resolve([])
        ]);

        const normalizedLegacy = legacyAlerts.map(normalizeLegacySosAlert);
        const normalizedSecurity = securitySosAlerts.map(normalizeSecuritySosAlert);

        const merged = [...normalizedSecurity, ...normalizedLegacy].sort(
            (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
        );

        res.status(200).json(merged);
    } catch (error) {
        console.error('Error fetching SOS alerts:', error);
        res.status(500).json({ message: 'Server Error fetching SOS alerts' });
    }
};

exports.getMySosHistory = async (req, res) => {
    try {
        const [legacyAlerts, securitySosAlerts] = await Promise.all([
            SosAlert.findAll({
                where: { user_id: req.user.id },
                order: [['timestamp', 'DESC']],
                limit: 100
            }),
            SecurityAlert
                ? SecurityAlert.findAll({
                      where: { user_id: req.user.id, alert_type: 'SOS_DISPATCHED' },
                      include: [{ model: User, attributes: ['id', 'name', 'email'], required: false }],
                      order: [['created_at', 'DESC']],
                      limit: 100
                  })
                : Promise.resolve([])
        ]);

        const normalizedLegacy = legacyAlerts.map(normalizeLegacySosAlert);
        const normalizedSecurity = securitySosAlerts.map(normalizeSecuritySosAlert);

        const merged = [...normalizedSecurity, ...normalizedLegacy].sort(
            (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
        );

        res.status(200).json({ alerts: merged });
    } catch (error) {
        console.error('Error fetching user SOS history:', error);
        res.status(500).json({ message: 'Server Error fetching SOS history' });
    }
};
