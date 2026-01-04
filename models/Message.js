const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const gifDataSchema = new Schema({
    id: String,
    fixedHeight: String,
    original: String,
    downsized: String,
    preview: String
}, { _id: false });

const messageSchema = new Schema({
    text: { 
        type: String,
        default: '',
        required: false // Make text optional
    },
    type: {
        type: String,
        enum: ['text', 'gif', 'sent'],
        default: 'text',
        required: true
    },
    nickname: { type: String, required: true },
    timestamp: { type: Date, required: true },
    sender: { type: String, required: true },
    avatarColor: String,
    gifData: gifDataSchema
});

// Add an index for faster queries
messageSchema.index({ timestamp: -1 });

module.exports = mongoose.model('Message', messageSchema);
