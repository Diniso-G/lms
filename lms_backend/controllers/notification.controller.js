const {Notification} = require('../models');

exports.notifyUsers = async (userIds, {type, message, link}) => {
    try{
        const ids = [...new Set(userIds)].filter(Boolean);
        if (!ids.length) return;  
        
        await Notification.bulkCreate(ids.map((userId) => ({userId, type, message, link: link || null })));
        
    } catch (err){
        console.error('Error! NotifyUsers failed', err);
    }
};

exports.getMyNotifications = async (req, res) => {
    try{
        const limit = Math.min(Number(req.query.limit) || 50, 100);
        const page = Math.max(Number(req.query.page) || 1, 1);

        const {rows, count} = await Notification.findAndCountAll({ 
            where: {userId: req.user.id }, 
            order: [['createdAt', 'DESC']],
            limit,
            offset: (page - 1) * limit
        });
        
        res.json({notifications: rows, total: count, page, pages: Math.ceil(count / limit )});

    } catch (err){
        console.error('Error! getMyNotifications:', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.getUnreadCount = async (req, res) => {
    try{
        const count = await Notification.count({where: {userId: req.user.id, isRead: false }});
        res.json({count});
        
    } catch (err){
        console.error('Error! getUnreadCount', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.markRead = async (req, res) => {
    try{
        await Notification.update({isRead: true}, {where: {id: req.params.id, userId: req.user.id } });
        res.json({message: 'Marked as read'});
        
    } catch (err){
        console.error('Error! markRead', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.markAllRead = async (req, res) => {
    try{
        await Notification.update({isRead: true}, {where: {userId: req.user.id, isRead: false } });
        res.json({message: 'All marked as read'});
        
    } catch (err){
        console.error('Error! markAllRead', err);
        res.status(500).json({message: 'Server error'});
    }
};

exports.deleteNotification = async (req, res) => {
    try{
        await Notification.destroy({where: {id: req.params.id, userId: req.user.id } });
        res.json({message: 'Deleted'});
        
    } catch (err){
        console.error('Error! deleteNotification', err);
        res.status(500).json({message: 'Server error'});
    }
};
