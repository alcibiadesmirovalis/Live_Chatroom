const express = require('express');
const cors = require('cors');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server);
const dbService = require('./database');
const userRoutes = require('./routes/userRoutes'); // Add this line

// Basic middleware
app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST']
}));
app.use(express.json());

// Mount the user routes
app.use('/api/users', userRoutes);

// Add connect endpoint
app.post('/api/users/connect', async (req, res) => {
    try {
        const { username } = req.body;
        if (!username) {
            return res.status(400).json({ error: 'Username is required' });
        }

        const userData = {
            username,
            avatarColor: req.body.avatarColor || '#000000'
        };

        const user = await dbService.createUser(userData);
        res.json({ 
            success: true, 
            user 
        });
    } catch (error) {
        console.error('Connection error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Online users endpoint
app.get('/api/users/online', async (req, res) => {
    try {
        const users = await dbService.getOnlineUsers();
        res.json({ users });
    } catch (err) {
        console.error('Error fetching online users:', err);
        res.status(500).json({ error: err.message });
    }
});

// Helper function to generate unique display name
async function generateUniqueDisplayName(username) {
    return new Promise((resolve, reject) => {
        dbService.db.get('SELECT MAX(CAST(SUBSTR(display_name, INSTR(display_name, "#") + 1) AS INTEGER)) as max_count FROM users WHERE username LIKE ?',
            [username + '%'],
            (err, row) => {
                if (err) {
                    reject(err);
                    return;
                }
                const nextCount = (row && row.max_count) ? (row.max_count || 0) + 1 : 1;
                resolve(nextCount > 1 ? `${username}#${nextCount}` : username);
            }
        );
    });
}

// Add color generation helper
const generateRandomColor = () => {
    const colors = [
        '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', 
        '#FFEEAD', '#D4A5A5', '#9B59B6', '#3498DB',
        '#E67E22', '#27AE60', '#F1C40F', '#E74C3C'
    ];
    return colors[Math.floor(Math.random() * colors.length)];
};

// Add middleware to handle connection errors
io.use((socket, next) => {
    socket.on('error', (error) => {
        console.error('Socket middleware error:', error);
    });
    next();
});

// Add active connections tracking
const activeConnections = new Map(); // username -> socket.id

// Add user tracking map
const connectedUsers = new Map(); // socket.id -> username

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('New socket connection:', socket.id);

    socket.on('user_connected', async (userData) => {
        try {
            console.log('User connected:', userData.username);
            connectedUsers.set(socket.id, userData.username);
            await dbService.updateUserStatus(userData.username, true);
            io.emit('userUpdate');
        } catch (error) {
            console.error('Error in user_connected:', error);
        }
    });

    socket.on('sendMessage', async (message) => {
        try {
            const savedMessage = await dbService.saveMessage(message);
            io.emit('message', savedMessage);
        } catch (error) {
            console.error('Error saving message:', error);
            socket.emit('messageError', { error: 'Failed to save message' });
        }
    });

    socket.on('disconnect', async () => {
        try {
            const username = connectedUsers.get(socket.id);
            if (username) {
                console.log('User disconnected:', username);
                await dbService.updateUserStatus(username, false);
                connectedUsers.delete(socket.id);
                io.emit('userUpdate');
            }
        } catch (error) {
            console.error('Error in disconnect:', error);
        }
    });
});

// Configure Socket.IO settings
io.engine.on('connection_error', (err) => {
    console.error('Connection error:', err);
});

// Add user endpoint
app.post('/api/users', async (req, res) => {
    const { username } = req.body;
    
    try {
        const display_name = await generateUniqueDisplayName(username);
        const userData = {
            username,
            display_name,
            avatar_color: generateRandomColor()
        };
        
        const result = await dbService.createUser(userData);
        io.emit('userUpdate');
        res.json({ 
            message: 'User registered', 
            username: display_name, 
            id: result.id 
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get online users endpoint
app.get('/api/users/online', async (req, res) => {
    try {
        const users = await dbService.getOnlineUsers();
        res.json({ users });
    } catch (err) {
        console.error('Error fetching online users:', err);
        res.status(500).json({ error: err.message });
    }
});

// Add logout endpoint
app.post('/api/users/logout', async (req, res) => {
    const { username } = req.body;
    
    try {
        const socketId = activeConnections.get(username);
        if (socketId) {
            const socket = io.sockets.sockets.get(socketId);
            if (socket) {
                socket.disconnect(true);
            }
            activeConnections.delete(username);
        }

        await dbService.logoutUser(username);
        io.emit('userUpdate');
        res.json({ success: true, message: 'User logged out successfully' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Add login endpoint
app.post('/api/login', async (req, res) => {
    try {
        const { username } = req.body;
        
        if (!username) {
            return res.status(400).json({ 
                success: false, 
                error: 'Username is required' 
            });
        }

        let user = await dbService.getUserByUsername(username);
        
        if (!user) {
            user = await dbService.createUser(username);
        }
        
        res.json({ 
            success: true, 
            user 
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Login failed' 
        });
    }
});

// Add endpoint to get user data
app.get('/api/users/:username', async (req, res) => {
    try {
        const username = req.params.username;
        const user = await dbService.getUserByUsername(username);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Add message endpoints
app.get('/api/messages', async (req, res) => {
    try {
        const messages = await dbService.getMessages();
        res.json(messages);
    } catch (err) {
        console.error('Error fetching messages:', err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/messages', async (req, res) => {
    try {
        const message = await dbService.saveMessage(req.body);
        io.emit('message', message); // Broadcast to all connected clients
        res.json(message);
    } catch (err) {
        console.error('Error saving message:', err);
        res.status(500).json({ error: err.message });
    }
});

// Add 404 handler
app.use((req, res, next) => {
    res.status(404).json({
        success: false,
        error: 'Not Found'
    });
});

// Add error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        success: false,
        error: err.message || 'Internal Server Error'
    });
});

// Start server
const PORT = 3001;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// Update server configuration
server.on('error', (error) => {
    console.error('Server error:', error);
});
