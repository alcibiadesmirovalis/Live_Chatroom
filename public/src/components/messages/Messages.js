import React, { useState } from 'react';
import './Messages.css';

const Messages = ({ message }) => {
    const [imageError, setImageError] = useState(false);

    return (
        <div className="message-line">
            <img 
                src={imageError ? '/default-avatar.png' : message.avatarUrl}
                onError={() => setImageError(true)}
                className="avatar"
                alt={`${message.nickname}'s avatar`}
            />
            <span className="username">{message.nickname}</span>
            <span className="message-text">{message.text}</span>
        </div>
    );
};

export default Messages;
