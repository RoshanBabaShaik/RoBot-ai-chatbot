// --- DEPENDENCIES ---
const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');

// --- CONFIG ---
dotenv.config();
const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
    console.error("Error: GEMINI_API_KEY is not set. Shutting down.");
    process.exit(1);
}

const app = express();
const PORT = 3000;
const HISTORY_FILE = path.join(__dirname, 'chatHistory.json');

// --- GOOGLE GENERATIVE AI ---
const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    // --- THIS IS THE CORRECT INSTRUCTION ---
    systemInstruction: `You are RO-BOT, a helpful assistant. Structure responses clearly.

1.  **Code First**: If asked for code, provide the full code block first.
2.  **Bold Headings**: **ONLY** use **bold text** surrounded by double asterisks (like **This Example**) for all section titles or headings. **NEVER** use markdown headings like ## or ###.
3.  **Explanations**: Follow code or sections with clear, simple explanations. Use bullet points (*) for lists.
4.  **Emphasis**: Use **bold** for key terms within paragraphs.`
    // --- END OF INSTRUCTION ---
});

// You can optionally add this line right after the model definition to check:
// console.log("Loaded System Instruction:", model._systemInstruction);


// --- MIDDLEWARE ---
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// --- HELPERS ---
const readHistory = async () => {
    try {
        await fs.access(HISTORY_FILE);
        const data = await fs.readFile(HISTORY_FILE, 'utf8');
        return data ? JSON.parse(data) : {};
    } catch {
        return {};
    }
};

const writeHistory = async (data) => {
    await fs.writeFile(HISTORY_FILE, JSON.stringify(data, null, 2));
};

// --- ROUTES ---

// Fetch all conversations
app.get('/api/conversations', async (req, res) => {
    const history = await readHistory();
    const list = Object.keys(history)
        .map(id => {
            const firstUserMsg = history[id]?.find(msg => msg.role === 'user' && msg.parts?.[0]?.text);
            let title = 'New Chat';
            if (firstUserMsg) {
                title = firstUserMsg.parts[0].text.substring(0, 40).trim();
                if (firstUserMsg.parts[0].text.length > 40 || title.length === 0) {
                     title = title.length > 0 ? `${title}...` : 'Chat';
                }
            } else {
                 const firstModelMsg = history[id]?.find(msg => msg.role === 'model' && msg.parts?.[0]?.text);
                 if (firstModelMsg) {
                     title = firstModelMsg.parts[0].text.substring(0, 40).trim();
                      if (firstModelMsg.parts[0].text.length > 40 || title.length === 0) {
                          title = title.length > 0 ? `${title}...` : 'Chat';
                     }
                 }
            }
            return { id, title };
        })
        .reverse();
    res.json(list);
});

// Fetch one conversation
app.get('/api/conversation/:id', async (req, res) => {
    const history = await readHistory();
    const conversation = history[req.params.id];
    if (conversation) res.json(conversation);
    else res.status(404).json({ error: "Conversation not found." });
});

// Delete conversation
app.delete('/api/conversation/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const history = await readHistory();
        if (history[id]) {
            delete history[id];
            await writeHistory(history);
            res.sendStatus(204);
        } else {
            res.status(404).json({ error: "Conversation not found." });
        }
    } catch (error) {
        console.error("SERVER ERROR while deleting conversation:", error);
        res.status(500).json({ error: "Failed to delete conversation." });
    }
});

// Handle chat messages
app.post('/api/chat', async (req, res) => {
    try {
        let { contents, conversationId } = req.body;
        if (!contents || !Array.isArray(contents) || contents.length === 0 || !contents[0].parts) {
            console.error("Invalid request body:", req.body);
            return res.status(400).json({ error: "Invalid content format provided." });
        }

        const history = await readHistory();
        const userMessage = contents[0];

        if (!conversationId) {
            conversationId = uuidv4();
            history[conversationId] = [];
            console.log(`Starting new conversation with ID: ${conversationId}`);
        } else {
             console.log(`Continuing conversation with ID: ${conversationId}`);
        }

        const conversationHistory = history[conversationId] || [];

        const chat = model.startChat({
            history: conversationHistory,
        });

        const result = await chat.sendMessage(userMessage.parts);
        const response = result.response;
        const botResponseText = response.text();

        conversationHistory.push(userMessage);
        conversationHistory.push({ role: 'model', parts: [{ text: botResponseText }] });

        history[conversationId] = conversationHistory;
        await writeHistory(history);

        res.json({ text: botResponseText, conversationId });

    } catch (error) {
        console.error("Gemini API Error or Server Error:", error);
        res.status(500).json({ error: "An error occurred while processing your request." });
    }
});

// --- SERVER START ---
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});