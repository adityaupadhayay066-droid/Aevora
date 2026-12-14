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

        const normalizedLegacy = legacyAlerts.map((a) => {
            const plain = a.toJSON ? a.toJSON() : a;
            return {
                ...plain,
                source_table: 'sos_alerts',
                emergency_type: plain.emergency_type || 'SOS Dispatch',
                location_name: plain.location || 'Location unavailable',
                timestamp: plain.timestamp || plain.created_at
            };
        });

        const normalizedSecurity = securitySosAlerts.map((a) => {
            const plain = a.toJSON ? a.toJSON() : a;
            let details = plain.details || {};
            if (typeof details === 'string') {
                try {
                    details = JSON.parse(details);
                } catch {
                    details = {};
                }
            }
            return {
                id: `sec-${plain.id}`,
                security_alert_id: plain.id,
                source_table: 'security_alerts',
                user_id: plain.user_id,
                User: plain.User || (details.passenger_email ? { name: details.passenger_name, email: details.passenger_email } : null),
                passenger_name: details.passenger_name || plain.User?.name || null,
                passenger_email: details.passenger_email || plain.User?.email || null,
                passenger_phone: details.passenger_phone || null,
                emergency_type: details.emergency_type || 'SOS_DISPATCHED',
                location_name: details.location_name || plain.location || 'Location unavailable',
                latitude: details.latitude ?? null,
                longitude: details.longitude ?? null,
                note: details.note || null,
                details,
                status: plain.resolved ? 'resolved' : 'active',
                timestamp: plain.created_at || plain.updated_at
            };
        });

        const merged = [...normalizedSecurity, ...normalizedLegacy].sort(
            (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
        );

        res.status(200).json(merged);
    } catch (error) {
        console.error('Error fetching SOS alerts:', error);
        res.status(500).json({ message: 'Server Error fetching SOS alerts' });
    }
};
