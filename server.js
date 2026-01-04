const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files - order is important
app.use('/dist', express.static(path.join(__dirname, 'public/dist')));
app.use(express.static(path.join(__dirname, 'public')));

// Middleware to handle client-side routing
app.use((req, res, next) => {
    if (!req.path.includes('.') && req.path !== '/') {
        return res.sendFile(path.join(__dirname, 'public', 'index.html'));
    }
    next();
});

// Handle remaining routes
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Socket.IO logic (unchanged)
const usernames = new Set();
const messages = [];

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('join', (username) => {
        if (usernames.has(username)) {
            socket.emit('usernameError', 'Username already taken. Please choose another.');
            return;
        }
        usernames.add(username);
        socket.username = username;
        io.emit('updateUsersList', Array.from(usernames));
        socket.emit('chat history', messages);
    });

    socket.on('chat message', (message) => {
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const chatMessage = { username: socket.username, message, timestamp };
        messages.push(chatMessage);
        io.emit('chat message', chatMessage);
    });

    socket.on('disconnect', () => {
        if (socket.username) {
            usernames.delete(socket.username);
            io.emit('updateUsersList', Array.from(usernames));
        }
        console.log('A user disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
