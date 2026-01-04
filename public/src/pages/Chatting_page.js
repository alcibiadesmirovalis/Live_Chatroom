import React, { useState } from 'react';
import Online_users from '../components/online_users/Online_users';
import ChatContainer from '../components/chat_container/Chat_container';
import './chatting_page.css';

const ChattingPage = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const toggleSidebar = () => {
        setIsSidebarOpen(!isSidebarOpen);
    };

    return (
        <div className="container">
            <button className="toggle-sidebar" onClick={toggleSidebar}>
                {isSidebarOpen ? '✕' : '☰'}
            </button>
            <div className={`overlay ${isSidebarOpen ? 'active' : ''}`} onClick={toggleSidebar}></div>
            <div className="box">
                <div className={`online-users ${isSidebarOpen ? 'active' : ''}`}>
                    <Online_users isOpen={isSidebarOpen} /> {/* Pass the isOpen prop */}
                </div>
                <div className="chat-section">
                    <ChatContainer />
                </div>
            </div>
        </div>
    );
};

export default ChattingPage;