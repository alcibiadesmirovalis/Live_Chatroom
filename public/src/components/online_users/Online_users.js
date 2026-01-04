import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { io } from 'socket.io-client';
import UserAvatar from '../user_avatar/User_avatar';
import styles from './Online_users.module.css';

const API_URL = 'http://localhost:3001';

const Online_users = ({ isOpen }) => { // Add isOpen prop
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [socket, setSocket] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const navigate = useNavigate();
    const location = useLocation();
    const userData = location.state;

    const fetchOnlineUsers = async () => {
        try {
            const response = await fetch('http://localhost:3001/api/users/online', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include'
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            console.log('Received online users:', data); // Debug log
            setOnlineUsers(data.users || []);
            setError(null);
        } catch (error) {
            console.error('Error fetching online users:', error);
            setError('Failed to load online users');
            setOnlineUsers([]);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (!userData?.username) {
            navigate('/');
            return;
        }

        const newSocket = io(API_URL, {
            withCredentials: true,
            transports: ['websocket', 'polling']
        });

        newSocket.on('connect', () => {
            console.log('Socket connected');
            // Emit user connected event when socket connects
            newSocket.emit('user_connected', userData);
        });

        newSocket.on('userUpdate', () => {
            fetchOnlineUsers(); // Fetch users when receiving update
        });

        setSocket(newSocket);

        // Clean up on unmount
        return () => {
            if (newSocket) {
                newSocket.disconnect();
            }
        };
    }, [userData]);

    useEffect(() => {
        if (!userData?.username) {
            navigate('/');
            return;
        }

        // Initial fetch
        fetchOnlineUsers();

        // Set up polling
        const interval = setInterval(fetchOnlineUsers, 5000);

        return () => {
            clearInterval(interval);
        };
    }, [userData, navigate]);

    // Update unload handler to properly log out
    useEffect(() => {
        const handleUnload = async () => {
            if (userData?.username) {
                try {
                    await fetch(`${API_URL}/api/users/logout`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({ username: userData.username }),
                        keepalive: true
                    });
                } catch (error) {
                    console.error('Error during unload logout:', error);
                }
            }
        };

        window.addEventListener('beforeunload', handleUnload);
        
        return () => {
            handleUnload(); // Call handleUnload when component unmounts
            window.removeEventListener('beforeunload', handleUnload);
        };
    }, [userData]);

    const handleLogout = async () => {
        try {
            if (socket) {
                socket.disconnect();
                setSocket(null);
            }
            
            const response = await fetch(`${API_URL}/api/users/logout`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ username: userData.username })
            });

            if (!response.ok) {
                throw new Error('Logout failed');
            }

            setOnlineUsers(prevUsers => prevUsers.filter(user => user.username !== userData.username));
            navigate('/');
        } catch (error) {
            console.error('Error logging out:', error);
        }
    };

    return (
        <div className={`${styles.onlineUsersContainer} ${isOpen ? styles.active : ''}`}>
            <div className={styles.header}>
                <h3>Online Users</h3>
                {userData?.username && (
                    <div className={styles.userInfo}>
                        <UserAvatar 
                            user={{
                                username: userData.username,
                                avatarColor: userData.avatarColor
                            }}
                            size={32}
                        />
                        <span>Logged in as: {userData.username}</span>
                        <button onClick={handleLogout} className={styles.logoutButton}>
                            Logout
                        </button>
                    </div>
                )}
            </div>
            <div className={styles.usersList}>
                {isLoading && <div className={styles.loading}>Loading users...</div>}
                {error && <div className={styles.error}>{error}</div>}
                {!isLoading && !error && onlineUsers.length === 0 && (
                    <div className={styles.noUsers}>No other users online</div>
                )}
                {!isLoading && onlineUsers.map(user => (
                    <div key={user.userId || user.username} className={styles.userItem}>
                        <div className={styles.userItemLeft}>
                            <span className={styles.onlineDot}></span>
                            <UserAvatar 
                                user={{
                                    username: user.username,
                                    avatarColor: user.avatarColor
                                }}
                                size={28}
                            />
                            <span className={styles.userName}>
                                {user.username} {user.username === userData?.username ? '(You)' : ''}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Online_users;
