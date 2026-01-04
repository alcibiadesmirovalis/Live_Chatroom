import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login_chat from './components/login_chat/Login_chat';
import Chatting_page from './pages/Chatting_page';

function App() {
    return (
        <Router>
            <div className="App">
                <Routes>
                    <Route path="/" element={<Login_chat/>} />
                    <Route path="/chat" element={<Chatting_page/>} /> 
                </Routes>
            </div>
        </Router>
    );
}

export default App;