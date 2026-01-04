import React from 'react';
import './User_avatar.css';

const User_avatar = ({ user, size = 40 }) => {
    const { username, avatarColor } = user;
    const initials = username ? username.charAt(0).toUpperCase() : '?';

    const style = {
        backgroundColor: avatarColor || '#808080',
        width: `${size}px`,
        height: `${size}px`,
        fontSize: `${size * 0.4}px`
    };

    return (
        <div className="user-avatar" style={style}>
            {initials}
        </div>
    );
};

export default User_avatar;
