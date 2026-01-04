const express = require('express');
const router = express.Router();
const dbService = require('../database');

// Get online users
router.get('/online', async (req, res) => {
    try {
        const users = await dbService.getOnlineUsers();
        res.json({ users });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Connect user
router.post('/connect', async (req, res) => {
    try {
        const { username, avatarColor } = req.body;
        const user = await dbService.createUser({ username, avatarColor });
        res.json({ success: true, user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Logout user
router.post('/logout', async (req, res) => {
    try {
        const { username } = req.body;
        await dbService.logoutUser(username);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
