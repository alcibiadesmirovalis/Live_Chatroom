class DatabaseService {
    constructor() {
        this.messages = [];
    }

    async saveMessage(messageData) {
        const newMessage = {
            id: Date.now(),
            ...messageData,
            timestamp: new Date().toISOString()
        };
        this.messages.push(newMessage);
        return newMessage;
    }

    async getMessages() {
        return this.messages;
    }

    async getCurrentUser() {
        return {
            username: 'User',
            avatar_url: 'https://via.placeholder.com/40'
        };
    }
}

const dbService = new DatabaseService();
export const getCurrentUser = () => dbService.getCurrentUser();
export default dbService;
