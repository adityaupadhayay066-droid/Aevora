const { SupportTicket, SupportMessage, SupportAttachment, User } = require('../models');
const { Op } = require('sequelize');
const n8nService = require('../services/n8nService');
const path = require('path');
const fs = require('fs');

// User creates a ticket
exports.createTicket = async (req, res) => {
    try {
        const body = req.body || {};
        const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
        const category = typeof body.category === 'string' ? body.category.trim() : '';
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        const priority = body.priority || 'Medium';
        const user_id = req.user.id;

        if (!subject || !category || !message) {
            return res.status(400).json({
                success: false,
                message: 'subject, category, and message are required.'
            });
        }
        const allowedPriorities = ['Low', 'Medium', 'High', 'Urgent'];
        if (!allowedPriorities.includes(priority)) {
            return res.status(400).json({
                success: false,
                message: `Invalid priority. Allowed: ${allowedPriorities.join(', ')}.`
            });
        }

        const ticket = await SupportTicket.create({
            user_id,
            subject,
            message,
            category,
            priority: priority || 'Medium',
            status: 'Open'
        });

        // Add the initial message
        await SupportMessage.create({
            ticket_id: ticket.id,
            sender_type: 'User',
            sender_id: user_id,
            message
        });

        // Add attachments if any
        if (req.files && req.files.length > 0) {
            for (let file of req.files) {
                await SupportAttachment.create({
                    ticket_id: ticket.id,
                    file_url: `/uploads/attachments/${file.filename}`,
                    file_name: file.originalname,
                    file_type: file.mimetype
                });
            }
        }

        // Trigger n8n Automation asynchronously for immediate AI generated reply
        n8nService.triggerSupportWebhook(ticket, message, req.user).catch(err => {
            console.error('[SupportController] n8n automation webhook error:', err.message);
        });

        res.status(201).json({ success: true, message: 'Ticket created successfully', ticket });
    } catch (error) {
        console.error('Create ticket error:', error.message);
        res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// User fetches their tickets
exports.getUserTickets = async (req, res) => {
    try {
        const user_id = req.user.id;
        const tickets = await SupportTicket.findAll({
            where: { user_id },
            order: [['created_at', 'DESC']],
            include: [{ model: User, attributes: ['name', 'email'] }]
        });
        res.json({ success: true, tickets });
    } catch (error) {
        console.error('Fetch user tickets error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

// Get single ticket details
exports.getTicketDetails = async (req, res) => {
    try {
        const { id } = req.params;
        const ticket = await SupportTicket.findByPk(id, {
            include: [
                { model: User, attributes: ['id', 'name', 'email', 'profile_image'] },
                { 
                    model: SupportMessage,
                    include: [{ model: User, attributes: ['name', 'profile_image'] }]
                },
                { model: SupportAttachment }
            ],
            order: [[SupportMessage, 'created_at', 'ASC']]
        });

        if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });

        // Security check: Only the owner or an admin can view
        if (ticket.user_id !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        res.json({ success: true, ticket });
    } catch (error) {
        console.error('Fetch ticket details error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

// Add a reply to a ticket
exports.replyToTicket = async (req, res) => {
    try {
        const id = req.params.id || req.params.ticketId;
        const { message, status } = req.body;

        if (!message || typeof message !== 'string' || !message.trim()) {
            return res.status(400).json({ success: false, message: 'Reply message is required.' });
        }
        
        const ticket = await SupportTicket.findByPk(id);
        if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });

        // Security check
        if (ticket.user_id !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        const sender_type = req.user.role === 'admin' ? 'Admin' : 'User';
        const allowedStatuses = ['Open', 'In Progress', 'Resolved', 'Closed', 'Rejected', 'Needs Review'];

        if (status !== undefined) {
            if (req.user.role !== 'admin') {
                return res.status(403).json({ success: false, message: 'Only administrators may explicitly override ticket status.' });
            }
            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({ success: false, message: 'Invalid ticket status.' });
            }
        }

        await SupportMessage.create({
            ticket_id: ticket.id,
            sender_type,
            sender_id: req.user.id,
            message: message.trim()
        });

        // Update ticket status
        if (status && req.user.role === 'admin') {
            ticket.status = status;
        } else if (sender_type === 'User' && ticket.status === 'Resolved') {
            ticket.status = 'Open'; // Reopen if user replies
        } else if (sender_type === 'Admin' && ticket.status === 'Open') {
            ticket.status = 'In Progress';
        }
        
        // Save the latest admin reply to the main table as well
        if (sender_type === 'Admin') {
            ticket.admin_reply = message.trim();
        }
        
        await ticket.save();

        res.json({ success: true, message: 'Reply sent' });
    } catch (error) {
        console.error('Reply ticket error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

// Admin specific endpoints (Fetch all tickets)
exports.getAllTickets = async (req, res) => {
    try {
        const statusFilter = req.query.status;
        const whereClause = statusFilter && statusFilter !== 'All' ? { status: statusFilter } : {};

        const tickets = await SupportTicket.findAll({
            where: whereClause,
            include: [{ model: User, attributes: ['name', 'email'] }],
            order: [['created_at', 'DESC']]
        });
        
        res.json({ success: true, tickets });
    } catch (error) {
        console.error('Fetch all tickets error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

// Admin updates ticket status/priority
exports.updateTicket = async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Administrator privileges required to update ticket metadata.' });
        }

        const id = req.params.id || req.params.ticketId;
        const { status, priority } = req.body;
        const allowedStatuses = ['Open', 'In Progress', 'Resolved', 'Closed', 'Rejected', 'Needs Review'];
        const allowedPriorities = ['Low', 'Medium', 'High', 'Critical'];

        if (status !== undefined && !allowedStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid ticket status.' });
        }
        if (priority !== undefined && !allowedPriorities.includes(priority)) {
            return res.status(400).json({ success: false, message: 'Invalid ticket priority.' });
        }

        const ticket = await SupportTicket.findByPk(id);
        if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });

        if (status) ticket.status = status;
        if (priority) ticket.priority = priority;

        await ticket.save();
        res.json({ success: true, message: 'Ticket updated successfully' });
    } catch (error) {
        console.error('Update ticket error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

/**
 * Controlled download of support attachments with ownership verification and safe headers
 */
exports.getAttachment = async (req, res) => {
    try {
        const identifier = req.params.identifier || req.params.filename;
        if (!identifier) {
            return res.status(400).json({ success: false, message: 'Attachment identifier is required.' });
        }

        let attachment;
        if (/^\d+$/.test(identifier)) {
            attachment = await SupportAttachment.findByPk(Number(identifier), {
                include: [{ model: SupportTicket }]
            });
        } else {
            const exactFilename = path.basename(identifier);
            attachment = await SupportAttachment.findOne({
                where: {
                    [Op.or]: [
                        { file_name: exactFilename },
                        { file_url: exactFilename },
                        { file_url: `/uploads/attachments/${exactFilename}` },
                        { file_url: `/uploads/${exactFilename}` }
                    ]
                },
                include: [{ model: SupportTicket }]
            });
        }

        if (!attachment) {
            return res.status(404).json({ success: false, message: 'Attachment not found.' });
        }

        const isOwner = attachment.SupportTicket && Number(attachment.SupportTicket.user_id) === Number(req.user.id);
        const isAdmin = req.user.role === 'admin' || req.user.admin_role === 'super_admin';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({ success: false, message: 'Access denied: You do not own this ticket attachment.' });
        }

        const safeFilename = path.basename(attachment.file_url || attachment.file_name);
        let filePath = path.join(__dirname, '..', 'uploads', 'attachments', safeFilename);
        if (!fs.existsSync(filePath)) {
            filePath = path.join(__dirname, '..', 'uploads', safeFilename);
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'File not found on server.' });
        }

        const rawDownloadName = attachment.file_name || safeFilename;
        const sanitizedDownloadName = String(rawDownloadName).replace(/[\r\n"\\\/]/g, '_');
        res.setHeader('Content-Disposition', `attachment; filename="${sanitizedDownloadName}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'");
        return res.sendFile(path.resolve(filePath));
    } catch (error) {
        console.error('Download attachment error:', error);
        res.status(500).json({ success: false, message: 'Error retrieving attachment.' });
    }
};
