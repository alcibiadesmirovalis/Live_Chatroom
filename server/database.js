const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'chat.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to database:', err);
    } else {
        console.log('Connected to chat.db');
        init();
    }
});

// Add messages table creation to init()
function init() {
    db.serialize(() => {
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                userId TEXT PRIMARY KEY,
                username TEXT UNIQUE,
                avatarColor TEXT,
                isOnline INTEGER DEFAULT 0,
                lastSeen DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            sender TEXT NOT NULL,
            nickname TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            avatarColor TEXT,
            type TEXT
        )`);
    });
}

// Add message functions
function saveMessage(message) {
    return new Promise((resolve, reject) => {
        // First get the user's avatar color
        db.get('SELECT avatarColor FROM users WHERE username = ?', [message.sender], async (err, user) => {
            if (err) {
                reject(err);
                return;
            }

            const avatarColor = user ? user.avatarColor : '#808080';
            const timestamp = new Date().toISOString();

            try {
                const result = await new Promise((resolve, reject) => {
                    db.run(
                        `INSERT INTO messages (text, sender, nickname, timestamp, avatarColor, type) 
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [message.text, message.sender, message.nickname, timestamp, avatarColor, message.type],
                        function(err) {
                            if (err) reject(err);
                            else resolve(this.lastID);
                        }
                    );
                });

                resolve({
                    id: result,
                    ...message,
                    timestamp,
                    avatarColor
                });
            } catch (error) {
                reject(error);
            }
        });
    });
}

function getMessages() {
    return new Promise((resolve, reject) => {
        db.all('SELECT * FROM messages ORDER BY timestamp ASC', [], (err, rows) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(rows);
        });
    });
}

const dbService = {
    db, // Export the db instance for special queries
    getMessages,
    saveMessage,
    getUserByUsername: (username) => {
        return new Promise((resolve, reject) => {
            db.get('SELECT userId, username, avatarColor FROM users WHERE username = ?', 
                [username], 
                (err, row) => {
                    if (err) reject(err);
                    resolve(row);
                }
            );
        });
    },

    createUser: (userData) => {
        return new Promise((resolve, reject) => {
            console.log('Creating user with data:', userData);
            const userId = require('crypto').randomBytes(16).toString('hex');
            
            db.run(
                'INSERT INTO users (userId, username, avatarColor, isOnline) VALUES (?, ?, ?, ?)',
                [userId, userData.username, userData.avatarColor, 1],
                function(err) {
                    if (err) {
                        console.error('Error creating user:', err);
                        reject(err);
                        return;
                    }
                    
                    // Fetch the created user
                    db.get(
                        'SELECT userId, username, avatarColor, isOnline FROM users WHERE userId = ?',
                        [userId],
                        (err, user) => {
                            if (err) {
                                reject(err);
                                return;
                            }
                            console.log('Created user:', user);
                            resolve(user);
                        }
                    );
                }
            );
        });
    },

    updateUserStatus: (username, isOnline) => {
        return new Promise((resolve, reject) => {
            console.log(`Updating status for ${username} to ${isOnline}`);
            db.run(
                'UPDATE users SET isOnline = ?, lastSeen = CURRENT_TIMESTAMP WHERE username = ?',
                [isOnline ? 1 : 0, username],
                function(err) {
                    if (err) {
                        console.error('Error updating user status:', err);
                        reject(err);
                        return;
                    }
                    if (this.changes === 0) {
                        console.log('No user found to update');
                        reject(new Error('User not found'));
                        return;
                    }
                    resolve({ changes: this.changes });
                }
            );
        });
    },

    getOnlineUsers: () => {
        return new Promise((resolve, reject) => {
            db.all(
                'SELECT userId, username, avatarColor FROM users WHERE isOnline = 1',
                [],
                (err, rows) => {
                    if (err) {
                        console.error('Error fetching online users:', err);
                        reject(err);
                        return;
                    }
                    console.log('Found online users:', rows);
                    resolve(rows || []);
                }
            );
        });
    },

    logoutUser: (username) => {
        return new Promise((resolve, reject) => {
            db.run(
                'UPDATE users SET isOnline = 0 WHERE username = ?',
                [username],
                function(err) {
                    if (err) reject(err);
                    resolve({ changes: this.changes });
                }
            );
        });
    }
};

module.exports = dbService;
