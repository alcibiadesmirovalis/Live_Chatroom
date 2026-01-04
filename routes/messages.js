const express = require('express');
const router = express.Router();
const Message = require('../models/Message');

router.post('/api/messages', async (req, res) => {
    try {
        const { text, type, nickname, timestamp, sender, gifData } = req.body;
        
        let messageData = {
            text: ' ', // Always provide a space for SQLite NOT NULL constraint
            type: type || 'text',
            nickname,
            timestamp: timestamp || new Date(),
            sender
        };

        // For GIF messages, store the URLs in the text field as JSON
        if (type === 'gif' && gifData) {
            messageData.text = JSON.stringify({
                gifData: {
                    id: gifData.id,
                    fixedHeight: gifData.fixedHeight,
                    original: gifData.original,
                    downsized: gifData.downsized,
                    preview: gifData.preview
                }
            });
        }

        const message = new Message(messageData);
        const savedMessage = await message.save();

        // Parse GIF data back before sending response
        const responseMessage = {
            ...savedMessage.toObject(),
            gifData: type === 'gif' ? JSON.parse(savedMessage.text).gifData : null
        };
        
        // Emit through socket.io
        if (req.app.get('io')) {
            req.app.get('io').emit('message', responseMessage);
        }

        res.status(201).json(responseMessage);
    } catch (error) {
        console.error('Error saving message:', error);
        res.status(500).json({
            error: 'Error saving message',
            details: error.message
        });
    }
});

router.get('/api/messages', async (req, res) => {
    try {
        const messages = await Message.find().sort({ timestamp: 1 });
        
        // Parse GIF data for each message
        const processedMessages = messages.map(msg => {
            if (msg.type === 'gif') {
                try {
                    const parsedData = JSON.parse(msg.text);
                    return {
                        ...msg.toObject(),
                        gifData: parsedData.gifData
                    };
                } catch (e) {
                    console.error('Error parsing GIF data:', e);
                    return msg;
                }
            }
            return msg;
        });

        res.json(processedMessages);
    } catch (error) {
        console.error('Error fetching messages:', error);
        res.status(500).json({ error: 'Error fetching messages' });
    }
});

module.exports = router;
