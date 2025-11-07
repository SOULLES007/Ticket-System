/**
 * UIDTicketChat Component
 *
 * Public-facing ticket chat interface that requires only a ticket UID.
 *
 * Key Features:
 * - No authentication required - access via ticket UID
 * - Smart auto-scroll: Only scrolls when user is near bottom
 * - Real-time updates: 5s polling for new messages
 * - File uploads: Images and videos up to 50MB
 * - Mobile-friendly: Hamburger menu with sliding sidebar
 * - Persistent state: Saves ticket data to localStorage
 *
 * Layout: Centered UID input -> Two-column (sidebar | chat)
 * Theme: Gruvbox/Everforest hybrid for visual appeal
 */

import React, { useState, useEffect, useRef } from 'react';
import './UIDTicketChat.css';

// ========== TYPE DEFINITIONS ==========

interface Message {
  id: number;
  ticket_id: number;
  sender: string;
  sender_type: string; // 'user' or 'admin'
  content: string;
  file_url?: string;
  timestamp: string;
}

interface Ticket {
  id: number;
  ticket_uid: string;
  issue: string;
  account: string;
  status: string;
  timestamp: string;
  priority: string;
  assignedTo?: string | null;
  user_name?: string; // Add user name field
  [key: string]: any; // For other dynamic fields based on issue type
}

const UIDTicketChat: React.FC = () => {
  const [ticketUid, setTicketUid] = useState<string>('');
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sidebar state for mobile
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  // Saved tickets state
  const [savedTickets, setSavedTickets] = useState<string[]>([]);

  // Load saved tickets list
  useEffect(() => {
    const loadSavedTickets = () => {
      const saved = localStorage.getItem('savedTickets');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setSavedTickets(Array.isArray(parsed) ? parsed : []);
        } catch (e) {
          console.error('Error loading saved tickets:', e);
          setSavedTickets([]);
        }
      }
    };

    loadSavedTickets();
    // Reload saved tickets when window gains focus
    window.addEventListener('focus', loadSavedTickets);
    return () => window.removeEventListener('focus', loadSavedTickets);
  }, []);

  // Handle selecting a saved ticket
  const handleSelectSavedTicket = async (uid: string) => {
    setTicketUid(uid);
    setError(null);
    setLoading(true);

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const response = await fetch(`${backendUrl}/api/check_ticket_status/${uid.trim()}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch ticket');
      }

      const fetchedTicket = await response.json();
      setTicket(fetchedTicket);

      // Save ticket to localStorage
      localStorage.setItem(`ticket_${uid.trim()}`, JSON.stringify(fetchedTicket));
      localStorage.setItem('currentTicketUid', uid.trim());

      // Fetch messages for this ticket
      const messagesResponse = await fetch(`${backendUrl}/api/check_ticket_status/${uid.trim()}/messages`);

      if (messagesResponse.ok) {
        const fetchedMessages = await messagesResponse.json();
        setMessages(fetchedMessages);
        localStorage.setItem(`messages_${uid.trim()}`, JSON.stringify(fetchedMessages));
      }
    } catch (err) {
      setError('Error fetching ticket: ' + (err as Error).message);
      setTicket(null);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle removing a saved ticket
  const handleRemoveSavedTicket = (uid: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering the select action
    if (window.confirm(`Remove ticket ${uid} from saved list?`)) {
      const updated = savedTickets.filter(t => t !== uid);
      setSavedTickets(updated);
      localStorage.setItem('savedTickets', JSON.stringify(updated));
      // Clean up localStorage for this ticket
      localStorage.removeItem(`ticket_${uid}`);
      localStorage.removeItem(`messages_${uid}`);
    }
  };

  // Load ticket UID and messages from localStorage if available
  useEffect(() => {
    const savedTicketUid = localStorage.getItem('currentTicketUid');
    if (savedTicketUid) {
      setTicketUid(savedTicketUid);
      // Load the saved ticket details and messages if they exist
      const savedTicket = localStorage.getItem(`ticket_${savedTicketUid}`);
      const savedMessages = localStorage.getItem(`messages_${savedTicketUid}`);
      
      if (savedTicket) {
        try {
          const parsedTicket = JSON.parse(savedTicket);
          setTicket(parsedTicket);
          
          // Set the document title or do other initialization with the loaded ticket
        } catch (e) {
          console.error('Error parsing saved ticket:', e);
        }
      }
      
      if (savedMessages) {
        try {
          const parsedMessages = JSON.parse(savedMessages);
          setMessages(parsedMessages);
        } catch (e) {
          console.error('Error parsing saved messages:', e);
        }
      }
    }
  }, []);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (ticketUid && messages.length > 0) {
      localStorage.setItem(`messages_${ticketUid}`, JSON.stringify(messages));
    }
  }, [messages, ticketUid]);

  // Save ticket to localStorage whenever it changes
  useEffect(() => {
    if (ticket && ticketUid) {
      localStorage.setItem(`ticket_${ticketUid}`, JSON.stringify(ticket));
    }
  }, [ticket, ticketUid]);

  // Clear previous ticket data when ticketUid changes
  useEffect(() => {
    const previousTicketUid = localStorage.getItem('previousTicketUid');
    if (previousTicketUid && previousTicketUid !== ticketUid) {
      // Remove old ticket data
      localStorage.removeItem(`ticket_${previousTicketUid}`);
      localStorage.removeItem(`messages_${previousTicketUid}`);
    }
    localStorage.setItem('previousTicketUid', ticketUid);
  }, [ticketUid]);

  /**
   * Smart auto-scroll: Only scroll to bottom if user is already near bottom
   * This prevents annoying auto-scroll when user is reading older messages
   */
  useEffect(() => {
    const messagesContainer = messagesEndRef.current?.parentElement;
    if (!messagesContainer) return;

    const { scrollTop, scrollHeight, clientHeight } = messagesContainer;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;

    // Only auto-scroll if user is already at or near the bottom
    if (isNearBottom && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Setup polling when ticket is loaded
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (ticket && ticketUid) {
      // Initial fetch
      fetchMessagesByTicketUid();

      // Start polling for messages every 5 seconds
      interval = setInterval(async () => {
        await fetchMessagesByTicketUid();
      }, 5000); // Poll every 5 seconds

      setPollingInterval(interval);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [ticket, ticketUid]); // Removed pollingInterval from dependencies to avoid re-triggering

  // Clear current ticket when component unmounts
  useEffect(() => {
    return () => {
      // Optionally clear current ticket on unmount if needed
      // localStorage.removeItem('currentTicketUid');
    };
  }, []);

  const fetchTicket = async () => {
    if (!ticketUid.trim()) {
      setError('Please enter a ticket UID');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const response = await fetch(`${backendUrl}/api/check_ticket_status/${ticketUid.trim()}`);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to fetch ticket');
      }
      
      const fetchedTicket = await response.json();
      setTicket(fetchedTicket);
      
      // Save ticket to localStorage
      localStorage.setItem(`ticket_${ticketUid.trim()}`, JSON.stringify(fetchedTicket));
      localStorage.setItem('currentTicketUid', ticketUid.trim());

      // Add to saved tickets array
      const savedTickets = localStorage.getItem('savedTickets');
      let ticketsArray = savedTickets ? JSON.parse(savedTickets) : [];
      if (!ticketsArray.includes(ticketUid.trim())) {
        ticketsArray.unshift(ticketUid.trim());
        localStorage.setItem('savedTickets', JSON.stringify(ticketsArray));
      }

      // Fetch messages for this ticket
      await fetchMessagesByTicketUid();
    } catch (err) {
      setError('Error fetching ticket: ' + (err as Error).message);
      setTicket(null);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };



  const fetchMessagesByTicketUid = async () => {
    if (!ticketUid.trim()) return;

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      
      // Use the new endpoint that fetches messages directly by ticket UID
      const messagesResponse = await fetch(`${backendUrl}/api/check_ticket_status/${ticketUid.trim()}/messages`);
      
      if (!messagesResponse.ok) {
        throw new Error('Failed to fetch messages');
      }
      
      const fetchedMessages = await messagesResponse.json();
      setMessages(fetchedMessages);
      
      // Save messages to localStorage
      localStorage.setItem(`messages_${ticketUid.trim()}`, JSON.stringify(fetchedMessages));
    } catch (err) {
      setError('Error fetching messages: ' + (err as Error).message);
    }
  };

  const sendNewMessage = async () => {
    if ((!newMessage.trim() && !selectedFile) || !ticketUid.trim()) return;

    setIsSending(true);
    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';

      // Use FormData to handle both text and file uploads
      const formData = new FormData();
      formData.append('content', newMessage);
      if (selectedFile) {
        formData.append('file', selectedFile);
      }

      // Send the message using the UID endpoint (no authentication required)
      const response = await fetch(`${backendUrl}/api/check_ticket_status/${ticketUid.trim()}/messages`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to send message');
      }

      setNewMessage('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await fetchMessagesByTicketUid(); // Refresh messages
    } catch (err) {
      setError('Error sending message: ' + (err as Error).message);
    } finally {
      setIsSending(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      // Check file size (50MB limit)
      if (file.size > 50 * 1024 * 1024) {
        setError('File size must be less than 50MB');
        return;
      }
      setSelectedFile(file);
      setError(null);
    }
  };

  const handleTicketUidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTicket();
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (ticket) {
        sendNewMessage();
      } else {
        fetchTicket();
      }
    }
  };

  /**
   * Toggle sidebar for mobile
   */
  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  /**
   * Close sidebar when clicking overlay
   */
  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="uid-ticket-chat">
      {!ticket ? (
        // Centered UID input before ticket is loaded
        <div className="uid-input-centered">
          <div className="centered-form-container">
            <h2>Ticket Support</h2>
            <form onSubmit={handleTicketUidSubmit} className="centered-uid-form">
              <div className="form-group-centered">
                <label htmlFor="ticketUid">Enter Ticket UID</label>
                <input
                  type="text"
                  id="ticketUid"
                  value={ticketUid}
                  onChange={(e) => setTicketUid(e.target.value)}
                  placeholder="Enter your ticket UID"
                  disabled={loading}
                />
                <button type="submit" className="btn" disabled={loading}>
                  {loading ? 'Loading...' : 'Load Ticket'}
                </button>
              </div>
            </form>
            {error && <div className="user-tickets-error">{error}</div>}

            {/* Saved Tickets Section */}
            {savedTickets.length > 0 && (
              <div className="saved-tickets-section">
                <h3>📌 Your Saved Tickets</h3>
                <div className="saved-tickets-list">
                  {savedTickets.map((uid) => (
                    <div
                      key={uid}
                      className="saved-ticket-item"
                      onClick={() => handleSelectSavedTicket(uid)}
                    >
                      <span className="saved-ticket-uid">{uid}</span>
                      <button
                        className="remove-ticket-btn"
                        onClick={(e) => handleRemoveSavedTicket(uid, e)}
                        title="Remove from saved"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        // Two-column layout when ticket is loaded
        <div className="chat-layout">
          {/* Sidebar overlay for mobile */}
          <div
            className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
            onClick={closeSidebar}
          />

          {/* Left Column: UID Input + Ticket Status */}
          <div className={`left-column ${sidebarOpen ? 'open' : ''}`}>
            <div className="uid-section">
              <h3>Ticket UID</h3>
              <form onSubmit={handleTicketUidSubmit} className="ticket-uid-form">
                <div className="form-group">
                  <input
                    type="text"
                    id="ticketUid"
                    value={ticketUid}
                    onChange={(e) => setTicketUid(e.target.value)}
                    placeholder="Enter ticket UID"
                    disabled={loading}
                  />
                  <button type="submit" className="btn-small" disabled={loading}>
                    {loading ? 'Loading...' : 'Refresh'}
                  </button>
                </div>
              </form>
            </div>

            {/* Saved Tickets in Sidebar */}
            {savedTickets.length > 0 && (
              <div className="saved-tickets-sidebar">
                <h4>📌 Saved Tickets</h4>
                <div className="saved-tickets-list-sidebar">
                  {savedTickets.map((uid) => (
                    <div
                      key={uid}
                      className={`saved-ticket-item-sidebar ${uid === ticketUid ? 'active' : ''}`}
                      onClick={() => handleSelectSavedTicket(uid)}
                    >
                      <span className="saved-ticket-uid-short">{uid.substring(0, 15)}...</span>
                      <button
                        className="remove-ticket-btn-small"
                        onClick={(e) => handleRemoveSavedTicket(uid, e)}
                        title="Remove"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="ticket-status-section">
              <h3>Ticket Status</h3>
              <div className="ticket-info">
                <div className="info-row">
                  <span className="label">Ticket ID:</span>
                  <span className="value">#{ticket.id}</span>
                </div>
                <div className="info-row">
                  <span className="label">Issue:</span>
                  <span className="value">{ticket.issue}</span>
                </div>
                <div className="info-row">
                  <span className="label">Status:</span>
                  <div className={`ticket-status ${ticket.status.toLowerCase().replace(/\s+/g, '')}`}>
                    {ticket.status}
                  </div>
                </div>
                <div className="info-row">
                  <span className="label">Priority:</span>
                  <span className={`value priority-${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                </div>
                <div className="info-row">
                  <span className="label">Submitted:</span>
                  <span className="value">{new Date(ticket.timestamp).toLocaleString()}</span>
                </div>
                {ticket.assignedTo && (
                  <div className="info-row">
                    <span className="label">Assigned To:</span>
                    <span className="value">{ticket.assignedTo}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Chat */}
          <div className="right-column">
            <div className="chat-header">
              <button className="hamburger-menu" onClick={toggleSidebar} aria-label="Toggle menu">
                ☰
              </button>
              <h3>Conversation</h3>
            </div>

            <div className="messages-container">
              {messages.length > 0 ? (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`message ${message.sender_type === 'user' ? 'user-message' : 'admin-message'}`}
                  >
                    <div className="message-header">
                      <span className="sender">{message.sender_type === 'admin' ? 'Admin' : (ticket?.user_name || 'You')}</span>
                      <span className="timestamp">{new Date(message.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="message-content">
                      {message.content && <div>{message.content}</div>}
                      {message.file_url && (
                        <>
                          {message.file_url.match(/\.(jpeg|jpg|gif|png|webp)$/i) ? (
                            <img
                              src={`${process.env.REACT_APP_BACKEND_URL || ''}${message.file_url}`}
                              alt="Uploaded content"
                              className="uploaded-media uploaded-image"
                              onError={(e) => {
                                console.error('Failed to load image:', message.file_url);
                              }}
                            />
                          ) : message.file_url.match(/\.(mp4|webm|ogg|mov)$/i) ? (
                            <video
                              controls
                              className="uploaded-media uploaded-video"
                            >
                              <source
                                src={`${process.env.REACT_APP_BACKEND_URL || ''}${message.file_url}`}
                                type={`video/${message.file_url.split('.').pop() || 'mp4'}`.toLowerCase()}
                              />
                              Your browser does not support the video tag.
                            </video>
                          ) : (
                            <div className="unsupported-media">
                              <a
                                href={`${process.env.REACT_APP_BACKEND_URL || ''}${message.file_url}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Download file: {message.file_url.split('/').pop()}
                              </a>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state">No messages yet for this ticket.</div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="message-input-container">
              <div className="message-input-wrapper">
                <textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message here..."
                  className="message-input"
                  disabled={isSending}
                  onKeyPress={handleKeyPress}
                />
                {selectedFile && (
                  <div className="file-preview">
                    📎 {selectedFile.name}
                    <button
                      className="remove-file-btn"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
              <div className="message-actions">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept="image/*,video/*"
                  style={{ display: 'none' }}
                />
                <button
                  className="attach-file-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSending}
                  title="Attach image or video"
                >
                  📎
                </button>
                <button
                  onClick={sendNewMessage}
                  className="send-message-btn"
                  disabled={isSending || (!newMessage.trim() && !selectedFile) || !ticket}
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UIDTicketChat;