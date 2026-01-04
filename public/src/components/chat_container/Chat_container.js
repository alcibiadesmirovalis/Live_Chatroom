import React, { useState, useEffect, useRef } from 'react';
import { GiphyFetch } from '@giphy/js-fetch-api';
import { Grid } from '@giphy/react-components';
import data from '@emoji-mart/data'
import Picker from '@emoji-mart/react'
import User_avatar from '../user_avatar/User_avatar';
import { io } from 'socket.io-client';
import { useLocation } from 'react-router-dom';
import './chat_container.css';

const GIPHY_API_KEY = 'ZrI580QLenO31gTtM5vjpDimEB0ixk5E';
const gf = new GiphyFetch(GIPHY_API_KEY);
const SOCKET_URL = 'http://localhost:3001';

// Add these utility functions at the top of the file
const encodeEmoji = (str) => {
    return str.replace(/[\u{1F300}-\u{1F9FF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1F190}-\u{1F1FF}]|[\u{1F100}-\u{1F1FF}]|[\u{1F200}-\u{1F2FF}]/gu, 
    (match) => `[emoji:${match.codePointAt(0).toString(16)}]`);
};

const decodeEmoji = (str) => {
    return str.replace(/\[emoji:([0-9a-fA-F]+)\]/g, 
    (match, p1) => String.fromCodePoint(parseInt(p1, 16)));
};

const ChatContainer = () => {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [currentUser, setCurrentUser] = useState({
        nickname: 'Loading...',
        avatar: null
    });
    const [socket, setSocket] = useState(null);
    const location = useLocation();
    const userData = location.state;
    const messagesEndRef = useRef(null);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showGiphyPicker, setShowGiphyPicker] = useState(false);
    const [giphySearchTerm, setGiphySearchTerm] = useState('');
    const [isLoadingGif, setIsLoadingGif] = useState(false);
    const [giphyKey, setGiphyKey] = useState(0); // Add this new state

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Initialize socket connection
    useEffect(() => {
        const newSocket = io(SOCKET_URL, {
            withCredentials: true,
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000
        });
            
        newSocket.on('connect', () => {
            console.log('Connected to chat server with ID:', newSocket.id);
            setSocket(newSocket);
        });

        newSocket.on('connect_error', (error) => {
            console.error('Socket connection error:', error.message);
        });

        // Update message handler to prevent duplicates
        newSocket.on('message', (message) => {
            console.log('Received message:', message);
            setMessages(prevMessages => {
                // Check if message already exists
                const messageExists = prevMessages.some(
                    m => m.timestamp === message.timestamp && m.sender === message.sender
                );
                if (!messageExists) {
                    return [...prevMessages, message];
                }
                return prevMessages;
            });
        });

        return () => {
            if (newSocket) {
                console.log('Disconnecting socket');
                newSocket.disconnect();
            }
        };
    }, []);

    // Load messages from database
    useEffect(() => {
        const loadMessages = async () => {
            try {
                const response = await fetch(`${SOCKET_URL}/api/messages`);
                if (!response.ok) {
                    throw new Error('Failed to load messages');
                }
                const savedMessages = await response.json();
                setMessages(savedMessages);
            } catch (error) {
                console.error('Failed to load messages:', error);
            }
        };
        loadMessages();
    }, []);

    // Update current user when userData changes
    useEffect(() => {
        if (userData) {
            setCurrentUser({
                nickname: userData.username,
                avatar: userData.avatarColor
            });
        }
    }, [userData]);

    const handleSendMessage = async () => {
        if (newMessage.trim()) {
            const messageData = {
                text: encodeEmoji(newMessage), // Encode emojis before sending
                type: 'sent',
                nickname: userData.username,
                timestamp: new Date().toISOString(),
                sender: userData.username
                // Remove avatarUrl since it will be fetched from database
            };
            
            try {
                const response = await fetch(`${SOCKET_URL}/api/messages`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(messageData)
                });

                if (!response.ok) {
                    throw new Error('Failed to send message');
                }
                
                setNewMessage('');
            } catch (error) {
                console.error('Failed to send message:', error);
                alert('Failed to send message. Please try again.');
            }
        }
    };

    const isCurrentUserMessage = (message) => {
        return message.sender === userData?.username;  // Use userData instead of currentUser
    };

    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp);
        const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString([], { 
            month: 'short', 
            day: 'numeric',
            year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
        });
        return `${dateStr} at ${time}`;
    };

    const onEmojiSelect = (emoji) => {
        setNewMessage(prevMessage => prevMessage + emoji.native);
        // Don't close picker after selection to match iPhone behavior
    };

    // Update the fetchGifs function
    const fetchGifs = async (offset) => {
        try {
            if (giphySearchTerm) {
                const result = await gf.search(giphySearchTerm, {
                    offset,
                    limit: 10,
                    sort: 'relevant'
                });
                return result;
            } else {
                const result = await gf.trending({ offset, limit: 10 });
                return result;
            }
        } catch (error) {
            console.error('Error fetching GIFs:', error);
            return { data: [] };
        }
    };

    // Add this new function to handle search
    const handleGiphySearch = (e) => {
        setGiphySearchTerm(e.target.value);
        setGiphyKey(prev => prev + 1); // Force Grid to refresh
    };

    // Update onGifClick function
    const onGifClick = async (gif, e) => {
        e.preventDefault();
        setShowGiphyPicker(false);
        setIsLoadingGif(true);

        try {
            const messageData = {
                text: ' ', // Provide a space to satisfy SQLite constraint
                type: 'gif',
                nickname: userData.username,
                timestamp: new Date().toISOString(),
                sender: userData.username,
                gifData: {
                    id: gif.id,
                    fixedHeight: gif.images.fixed_height.url,
                    original: gif.images.original.url,
                    downsized: gif.images.downsized?.url || gif.images.fixed_height.url,
                    preview: gif.images.preview_gif?.url || gif.images.fixed_height.url
                }
            };

            const response = await fetch(`${SOCKET_URL}/api/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(messageData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.details || 'Failed to send GIF');
            }

            // Add message to state only if it has valid GIF data
            if (data.gifData) {
                setMessages(prev => [...prev, data]);
            }

        } catch (error) {
            console.error('Failed to send GIF:', error);
            alert('Failed to send GIF. Please try again.');
        } finally {
            setIsLoadingGif(false);
        }
    };

    // Update renderMessage function
    const renderMessage = (message) => {
        if (message.type === 'gif' && message.gifData) {
            const gifUrls = [
                message.gifData.fixedHeight,
                message.gifData.downsized,
                message.gifData.preview,
                message.gifData.original
            ].filter(Boolean);

            if (!gifUrls.length) {
                return <div className="message-error">GIF not available</div>;
            }

            return (
                <div className="gif-container">
                    <img 
                        src={gifUrls[0]}
                        alt="GIF"
                        className="message-gif"
                        onError={(e) => {
                            const currentIndex = gifUrls.indexOf(e.target.src);
                            const nextUrl = gifUrls[currentIndex + 1];
                            
                            if (nextUrl) {
                                e.target.src = nextUrl;
                            } else {
                                e.target.src = 'https://via.placeholder.com/200x200?text=GIF+Not+Available';
                                e.target.onerror = null;
                            }
                        }}
                        loading="lazy"
                    />
                </div>
            );
        }
        return message.text && message.text !== ' ' ? decodeEmoji(message.text) : '';
    };

    return (
        <div className="chat-container">
            <div className="chat-header">
                <h2>Chat Room</h2>
            </div>
            <div className="messages-container">
                <div className="messages-area">
                    {messages.map((message, index) => (
                        <div 
                            key={`${message.timestamp}-${index}`}
                            className={`message ${isCurrentUserMessage(message) ? 'sent' : 'received'}`}
                        >
                            <div className="message-inner">
                                <div className="message-avatar">
                                    <User_avatar 
                                        user={{
                                            username: message.nickname,
                                            avatarColor: message.avatarColor
                                        }}
                                    />
                                </div>
                                <div className="message-content">
                                    <span className="message-nickname">
                                        {message.nickname}
                                    </span>
                                    <div className="message-text">{renderMessage(message)}</div>
                                    <span className="message-timestamp">
                                        {formatTimestamp(message.timestamp)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>
            </div>
            <div className="input-area">
                <div className="emoji-button-container">
                    <button 
                        type="button" 
                        className="emoji-button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    >
                        😊
                    </button>
                    {showEmojiPicker && (
                        <div className="emoji-picker-container">
                            <Picker
                                data={data}
                                onEmojiSelect={onEmojiSelect}
                                theme="light"
                                set="native"
                                previewPosition="none"
                                emojiSize={25}
                                emojiButtonSize={35}
                                perLine={8}
                                searchPosition="none"
                                navPosition="bottom"
                                maxFrequentRows={2}
                                categories={[
                                    'frequent',
                                    'smileys',
                                    'people',
                                    'nature',
                                    'foods',
                                    'activity',
                                    'places',
                                    'objects',
                                    'symbols',
                                    'flags'
                                ]}
                            />
                        </div>
                    )}
                </div>
                <div className="giphy-button-container">
                    <button 
                        type="button" 
                        className="giphy-button"
                        onClick={() => setShowGiphyPicker(!showGiphyPicker)}
                        disabled={isLoadingGif}
                    >
                        GIF
                    </button>
                    {showGiphyPicker && (
                        <div className="giphy-picker-container">
                            <div className="giphy-search">
                                <input
                                    type="text"
                                    placeholder="Search GIFs..."
                                    value={giphySearchTerm}
                                    onChange={handleGiphySearch}
                                />
                            </div>
                            <div className="giphy-grid">
                                <Grid
                                    key={giphyKey} // Add this key prop
                                    onGifClick={onGifClick}
                                    fetchGifs={fetchGifs}
                                    width={320}
                                    columns={2}
                                    gutter={6}
                                    noLink={true}
                                    hideAttribution={true}
                                />
                            </div>
                        </div>
                    )}
                </div>
                <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                    onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                            handleSendMessage();
                        }
                    }}
                />
                <button type="button" onClick={handleSendMessage}>Send</button>
            </div>
        </div>
    );
};

export default ChatContainer;
