const {User} = require('../models');

module.exports = async (req, res, next) => {
   try {
        const user = await User.findByPk(req.user.id, {attributes: {exclude: ['password']}});
        if (!user || !user.isActive) return res.status(401).json({error: 'Account unavailable'});
        req.me = user;
        next();
    } catch (err) {
        console.error('currentUser error:', err);
        res.status(500).json({ error: 'Server Error'});
    }
};