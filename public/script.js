document.addEventListener('DOMContentLoaded', () => {
    // --- ELEMENT SELECTORS ---
    const chatBody = document.querySelector(".chat-body");
    const chatForm = document.querySelector(".chat-form");
    const messageInput = document.querySelector(".message-input");
    const newChatButton = document.querySelector('.new-chat-btn');
    const historyList = document.querySelector('.chat-history-list');
    const quickLinksContainer = document.querySelector('.quick-links-container');
    const initialWelcome = document.getElementById('initial-welcome');
    
    // Selectors for sidebar control
    const menuToggleBtn = document.querySelector('.menu-toggle-btn');
    const closeSidebarBtn = document.querySelector('.close-sidebar-btn');
    const sidebar = document.querySelector('.sidebar');

    // Selectors from your new code
    const attachFileButton = document.getElementById('attach-file-button');
    const fileInput = document.getElementById('file-input');
    const attachmentPreview = document.getElementById('attachment-preview');
    const emojiButton = document.getElementById('emoji-button'); // <-- ADDED EMOJI BUTTON

    // --- STATE MANAGEMENT ---
    let currentConversationId = null;
    let attachedFile = null;

    // --- API ENDPOINTS ---
    const CHAT_API_URL = '/api/chat';
    const CONVERSATIONS_API_URL = '/api/conversations';
    const CONVERSATION_DETAIL_API_URL = '/api/conversation';
    const CONVERSATION_DELETE_API_URL = '/api/conversation';

    // --- PDF.js Setup ---
    if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
    }

    // --- HELPER FUNCTIONS ---

    /**
     * Helper function to extract text from a PDF.
     */
    const extractPdfText = async (fileData) => {
        const loadingTask = window.pdfjsLib.getDocument({ data: fileData });
        const pdf = await loadingTask.promise;
        let allText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            allText += pageText + '\n\n';
        }
        return allText;
    };

    /**
     * NEW Helper function to cleanly remove the attachment.
     */
    const removeAttachment = () => {
        attachedFile = null;
        fileInput.value = ''; // Clear the file input
        if (attachmentPreview) {
            attachmentPreview.innerHTML = '';
            attachmentPreview.style.display = 'none';
        }
    };

    /**
     * Utility function to escape HTML special characters.
     */
    const escapeHTML = (str) => {
        if (!str) return '';
        return str.replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;')
                  .replace(/'/g, '&#39;');
    };
    
    // (Your existing renderFullChat, loadConversation, loadHistoryList go here...)
    // ... (Omitting them for brevity) ...

    // --- CORE CHAT FUNCTIONS ---

    /**
     * Renders a message in the chat body. Escapes user input, uses markdown for bot input.
     */
    const renderMessage = (role, text) => {
        const isUser = role === 'user';
        const messageContainer = document.createElement('div');
        messageContainer.className = `message ${isUser ? 'user-message' : 'bot-message'}`;
        
        // Escape user text; parse bot text as Markdown
        const formattedText = isUser ? escapeHTML(text) : formatMarkdownToHTML(text);

        let messageContent = `<div class="message-text">${formattedText}</div>`;
        if (!isUser) {
            messageContent = `<img src="images/logo.png" alt="RO-BOT Avatar" class="bot-avatar">${messageContent}`;
        }
        // Use innerHTML carefully, ensure formattedText is properly escaped/sanitized
        messageContainer.innerHTML = messageContent; 
        chatBody.appendChild(messageContainer);
        chatBody.scrollTo(0, chatBody.scrollHeight);
    };

    /**
     * REWRITTEN: Converts markdown text to HTML, correctly handling code blocks and escaping.
     */
    const formatMarkdownToHTML = (markdown) => {
        if (!markdown) return '';
    
        const codeBlockPlaceholder = '%%CODE_BLOCK_PLACEHOLDER%%';
        const codeBlocks = [];
    
        // 1. Extract and replace code blocks
        let processedMarkdown = markdown.replace(/```(\w*)\n([\s\S]+?)```/g, (match, lang, code) => {
            const language = lang || 'plaintext';
            const escapedCode = escapeHTML(code); // Escape code content
            const blockHtml = `
                <div class="code-container">
                    <div class="code-header">
                        <span class="language-name">${language}</span>
                        <button class="copy-code-btn">
                            <span class="material-symbols-rounded">content_copy</span>
                            <span>Copy</span>
                        </button>
                    </div>
                    <pre><code class="language-${language}">${escapedCode}</code></pre>
                </div>
            `;
            codeBlocks.push(blockHtml);
            return codeBlockPlaceholder; // Replace with placeholder
        });
    
        // 2. Escape the remaining text (outside code blocks)
        processedMarkdown = escapeHTML(processedMarkdown);
    
        // 3. Process simple markdown in the escaped text (bold, italic, inline code, newlines)
        processedMarkdown = processedMarkdown
            .replace(/\*\*(.*?)\*\*/g, '&lt;strong&gt;$1&lt;/strong&gt;') // Use escaped tags first
            .replace(/\*(.*?)\*/g, '&lt;em&gt;$1&lt;/em&gt;')
            .replace(/`([^`]+)`/g, (match, inlineCode) => `&lt;code&gt;${inlineCode}&lt;/code&gt;`) // Content already escaped
            .replace(/\n/g, '&lt;br&gt;');
    
        // 4. Restore code blocks
        processedMarkdown = processedMarkdown.replace(new RegExp(codeBlockPlaceholder, 'g'), () => {
            // Shift removes and returns the first element
            return codeBlocks.shift() || ''; 
        });

        // 5. Un-escape the simple markdown tags (strong, em, code, br)
        // We MUST do this AFTER restoring code blocks so we don't unescape inside them.
         processedMarkdown = processedMarkdown
            .replace(/&lt;strong&gt;/g, '<strong>')
            .replace(/&lt;\/strong&gt;/g, '</strong>')
            .replace(/&lt;em&gt;/g, '<em>')
            .replace(/&lt;\/em&gt;/g, '</em>')
            .replace(/&lt;code&gt;/g, '<code>') // For inline code
            .replace(/&lt;\/code&gt;/g, '</code>') // For inline code
            .replace(/&lt;br&gt;/g, '<br>');
                   
        return processedMarkdown;
    };


    const renderFullChat = (messages) => {
        chatBody.innerHTML = '';
        if (messages?.length) {
            messages.forEach(msg => {
                if (msg?.role && msg.parts?.[0]?.text) {
                    renderMessage(msg.role, msg.parts[0].text);
                }
            });
        }
        setupCopyAndRenderMath();
    };

     const loadConversation = async (id) => {
         if (!id) return;
         try {
             const response = await fetch(`${CONVERSATION_DETAIL_API_URL}/${id}`);
             if (!response.ok) throw new Error('Failed to load conversation.');
             const messages = await response.json();
             currentConversationId = id;
             renderFullChat(messages);
             if (initialWelcome) initialWelcome.style.display = 'none';
             if (quickLinksContainer) quickLinksContainer.style.display = 'none';
             document.querySelectorAll('.history-item').forEach(item => {
                 item.classList.toggle('active', item.dataset.id === id);
             });
         } catch (error) {
             console.error("Error loading conversation:", error);
             renderMessage('model', `Error: Could not load the selected chat.`);
         }
    };

    const loadHistoryList = async () => {
         if (!historyList) return;
         try {
             const response = await fetch(CONVERSATIONS_API_URL);
             if (!response.ok) throw new Error("Failed to fetch history");
             const conversations = await response.json();
             historyList.innerHTML = ''; // Clear existing list
             conversations.forEach(convo => {
                 const div = document.createElement('div');
                 div.className = 'history-item';
                 div.dataset.id = convo.id;
                 div.innerHTML = `<span class="history-title">${convo.title}</span><button class="delete-chat-btn" title="Delete chat"><span class="material-symbols-rounded">delete</span></button>`;
                 historyList.appendChild(div);
             });
         } catch (error) {
             console.error("Failed to load history:", error);
         }
    };
    
    const createMessageElement = (content, classes) => {
        const div = document.createElement("div");
        div.className = `message ${classes}`;
        div.innerHTML = content;
        return div;
    };

    /**
     * Initializes syntax highlighting, math rendering, and copy button listeners.
     */
    const setupCopyAndRenderMath = () => {
        // 1. Highlight code
        if (window.hljs) {
            document.querySelectorAll('pre code:not(.hljs)').forEach((block) => {
                // Since we manually escaped, we tell highlight.js it's safe
                block.parentNode.dataset.highlighted = 'yes'; 
                hljs.highlightElement(block);
            });
        }
        
        // 2. Render Math
        if (window.renderMathInElement) {
             renderMathInElement(chatBody, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }] });
        }
    
        // 3. Add copy button listeners
        document.querySelectorAll('.copy-code-btn').forEach(button => {
            // Check if listener was already added
            if (button.dataset.listenerAdded) return;
    
            button.dataset.listenerAdded = 'true'; // Mark as added
            button.addEventListener('click', () => {
                const container = button.closest('.code-container');
                const code = container.querySelector('pre code');
                const textToCopy = code.textContent;
    
                navigator.clipboard.writeText(textToCopy).then(() => {
                    button.innerHTML = '<span class="material-symbols-rounded">check</span><span>Copied!</span>';
                    // Reset button text after 2 seconds
                    setTimeout(() => {
                        button.innerHTML = '<span class="material-symbols-rounded">content_copy</span><span>Copy</span>';
                    }, 2000);
                }).catch(err => {
                    console.error('Failed to copy text: ', err);
                    button.innerHTML = '<span>Error</span>';
                });
            });
        });
    };
    
    const startNewChat = () => location.reload();

    /**
     * handleOutgoingMessage
     */
    const handleOutgoingMessage = async (userMessageText) => {
        const trimmedMessage = userMessageText.trim();
        const localAttachedFile = attachedFile; // Store file locally

        if (!trimmedMessage && !localAttachedFile) return;

        if (initialWelcome) initialWelcome.style.display = 'none';
        if (quickLinksContainer) quickLinksContainer.style.display = 'none';

        let userMessageForDisplay = trimmedMessage;
        if (localAttachedFile && localAttachedFile.type === 'image') {
            userMessageForDisplay = trimmedMessage || "Sent an image";
        } else if (localAttachedFile && localAttachedFile.type === 'text') {
            userMessageForDisplay = `${trimmedMessage}\n(Attached ${localAttachedFile.name})`;
        }
        
        // Pass the raw text to renderMessage, it will handle escaping
        renderMessage('user', userMessageForDisplay.trim());
        
        messageInput.value = "";
        messageInput.style.height = 'auto';
        removeAttachment(); // <-- Use new helper function to clear attachment

        const thinkingIndicator = createMessageElement(`<img src="images/logo.png" alt="RO-BOT Avatar" class="bot-avatar"><div class="thinking-spinner"></div>`, "bot-message thinking-message");
        chatBody.appendChild(thinkingIndicator);
        chatBody.scrollTo(0, chatBody.scrollHeight);

        const userMessageParts = [];
        if (trimmedMessage) {
            userMessageParts.push({ text: trimmedMessage });
        }
        if (localAttachedFile) {
            if (localAttachedFile.type === 'image') {
                userMessageParts.push({
                    inlineData: { mimeType: localAttachedFile.mimeType, data: localAttachedFile.data }
                });
            } else if (localAttachedFile.type === 'text') {
                const fileTextContent = `\n\n--- Start of attached file: ${localAttachedFile.name} ---\n\n${localAttachedFile.content}\n--- End of attached file: ${localAttachedFile.name} ---`;
                userMessageParts.push({ text: fileTextContent });
            }
        }
        
        const userMessagePayload = { role: 'user', parts: userMessageParts };

        try {
            const response = await fetch(CHAT_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [userMessagePayload],
                    conversationId: currentConversationId
                })
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || "Connection failed.");
            }
            const data = await response.json();
            thinkingIndicator.remove();
            renderMessage('model', data.text); // Render the bot's response
            setupCopyAndRenderMath(); // Apply highlighting, math, and copy buttons AFTER rendering
            if (!currentConversationId && data.conversationId) {
                currentConversationId = data.conversationId;
            }
            await loadHistoryList(); // Update history list
            document.querySelector(`.history-item[data-id="${currentConversationId}"]`)?.classList.add('active'); // Highlight active chat
        } catch (error) {
            thinkingIndicator.remove();
            attachedFile = localAttachedFile; // Restore file on failure
            if(attachedFile) {
                // Restore preview UI
                attachmentPreview.style.display = 'flex';
                const icon = attachedFile.name.endsWith('.pdf') ? 'description' : (attachedFile.type.startsWith('image/') ? 'image' : 'description');
                attachmentPreview.innerHTML = `<div class="file-name"><span class="material-symbols-rounded">${icon}</span> ${attachedFile.name}</div><button id="remove-file-btn" type="button" class="material-symbols-rounded">close</button>`;
                document.getElementById('remove-file-btn').addEventListener('click', removeAttachment);
            }
            renderMessage('model', `Error: ${error.message}`);
        }
    };

    // --- EVENT LISTENERS ---

    // Sidebar toggles and New Chat
    if (menuToggleBtn) menuToggleBtn.addEventListener('click', () => sidebar.classList.add('visible'));
    if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', () => sidebar.classList.remove('visible'));
    if (newChatButton) newChatButton.addEventListener('click', startNewChat);

    // History list delegation
    if (historyList) {
        historyList.addEventListener('click', async (e) => {
            const historyItem = e.target.closest('.history-item');
            if (!historyItem) return;
            const id = historyItem.dataset.id;
            if (e.target.closest('.delete-chat-btn')) {
                if (!confirm('Are you sure you want to delete this chat?')) return;
                try {
                    const response = await fetch(`${CONVERSATION_DELETE_API_URL}/${id}`, { method: 'DELETE' });
                    if (response.ok) {
                        historyItem.remove();
                        if (currentConversationId === id) startNewChat();
                    } else { alert("Failed to delete chat."); }
                } catch (err) { alert("An error occurred while deleting the chat."); }
            } else {
                loadConversation(id);
                sidebar.classList.remove('visible');
            }
        });
    }

    // Chat form submission
    if (chatForm) {
        chatForm.addEventListener("submit", (e) => {
            e.preventDefault();
            handleOutgoingMessage(messageInput.value);
        });
    }

    // Quick links
    if (quickLinksContainer) {
        quickLinksContainer.addEventListener('click', (e) => {
            if (e.target.tagName === 'BUTTON' && e.target.classList.contains('quick-link')) {
                handleOutgoingMessage(e.target.textContent);
            }
        });
    }

    // Message input (Enter key and auto-resize)
    if (messageInput) {
        messageInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleOutgoingMessage(messageInput.value);
            }
        });
        messageInput.addEventListener('input', () => {
            messageInput.style.height = 'auto';
            messageInput.style.height = `${Math.min(messageInput.scrollHeight, 150)}px`;
        });
    }
    
    /**
     * CORRECTED FILE ATTACHMENT BLOCK
     * This now treats PDFs as images (Base64) instead of trying to extract text.
     */
    // --- Start of REPLACEMENT block ---

if (attachFileButton && fileInput && attachmentPreview) {
    attachFileButton.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            const reader = new FileReader();

            // --- Start: New UI/Validation Logic from your code ---
            if (file.size > 4 * 1024 * 1024) { // 4MB limit
                alert("File is too large (max 4MB).");
                fileInput.value = '';
                return;
            }

            // Show the new preview bubble
            attachmentPreview.style.display = 'flex';
            const icon = file.type.startsWith('image/') ? 'image' : (file.type === 'application/pdf' ? 'description' : 'text_snippet');
            attachmentPreview.innerHTML = `<div class="file-name"><span class="material-symbols-rounded">${icon}</span> ${file.name}</div><button id="remove-file-btn" type="button" class="material-symbols-rounded">close</button>`;
            
            // Add listener to the new remove button
            document.getElementById('remove-file-btn').addEventListener('click', removeAttachment);
            // --- End: New UI/Validation Logic ---

            // --- Start: Our existing processing logic ---
            
            // CASE 1: Image File
            if (file.type.startsWith('image/')) {
                reader.onload = () => {
                    attachedFile = {
                        type: 'image',
                        name: file.name,
                        mimeType: file.type,
                        data: reader.result.split(',')[1] // Base64 data
                    };
                };
                reader.readAsDataURL(file);
            
            // CASE 2: Text File
            } else if (file.type === 'text/plain') {
                reader.onload = () => {
                    attachedFile = {
                        type: 'text',
                        name: file.name,
                        content: reader.result // Text content
                    };
                };
                reader.readAsText(file);

            // CASE 3: PDF File (NOW TREATED LIKE AN IMAGE)
            } else if (file.type === 'application/pdf') {
                reader.onload = () => {
                    attachedFile = {
                        type: 'image', // Set type to 'image' to use the 'inlineData' logic
                        name: file.name,
                        mimeType: file.type, // 'application/pdf'
                        data: reader.result.split(',')[1] // Get Base64 data
                    };
                };
                reader.readAsDataURL(file); // Read as Data URL, not ArrayBuffer
            
            // CASE 4: Unsupported File
            } else {
                alert(`File type not supported: ${file.type}`);
                removeAttachment(); // Use helper to clean up
            }
            // --- End: Our existing processing logic ---

        } else {
            removeAttachment(); // Use helper to clean up
        }
    });
}

// --- End of REPLACEMENT block ---

    /**
     * ADDED EMOJI BUTTON LISTENER
     * From your code.
     */
    if (emojiButton) {
        emojiButton.addEventListener('click', () => {
            messageInput.value += ' 😊';
            messageInput.focus();
        });
    }

    // --- INITIALIZE ---
    loadHistoryList();
});