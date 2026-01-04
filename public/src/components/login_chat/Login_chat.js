import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Login_chat.css';

function Login_chat() {
    const [username, setUsername] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const generateRandomColor = () => {
        const colors = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', 
            '#FFEEAD', '#D4A5A5', '#9B59B6', '#3498DB',
            '#E74C3C', '#2ECC71', '#F1C40F', '#1ABC9C'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!username.trim()) {
            setError('Username is required');
            return;
        }

        try {
            const userData = {
                username: username.trim(),
                avatarColor: generateRandomColor()
            };

            const response = await fetch('http://localhost:3001/api/users/connect', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(userData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to connect');
            }

            if (data.success && data.user) {
                navigate('/chat', { state: data.user });
            } else {
                throw new Error('Invalid server response');
            }
        } catch (error) {
            console.error('Login error:', error);
            setError(error.message || 'Failed to join chat. Please try again.');
        }
    };

    return (
        <div className="login-container">
            <form className="login-form" onSubmit={handleSubmit}>
                <h2>Join Chat</h2>
                {error && <div className="error-message">{error}</div>}
                <input 
                    type="text"
                    placeholder="Enter your username"
                    className="login-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                />
                <button type="submit" className="login-button">
                    Join Chat
                </button>
            </form>
        </div>
    );
}

export default Login_chat;
