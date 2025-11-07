import React, { useState, useEffect, useRef } from 'react';
import './TicketPanel.css';

interface Ticket {
  id: number;
  issue: string;
  account: string;
  status: string;
  timestamp: string;
  assignedTo?: string | null;
  priority: string;
  [key: string]: any; // For other dynamic fields based on issue type
}

interface Message {
  id: number;
  ticketId: number;
  sender: string;
  sender_type: string; // 'user' or 'admin'
  content: string;
  file_url?: string;
  timestamp: string;
  read: boolean;
}

const TicketPanel: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [messages, setMessages] = useState<Record<number, Message[]>>({});
  const [newMessage, setNewMessage] = useState<Record<number, string>>({});
  const [selectedFiles, setSelectedFiles] = useState<Record<number, File | null>>({});
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Grouped tickets by issue type
  const [groupedTickets, setGroupedTickets] = useState<Record<string, Ticket[]>>({});
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);

  useEffect(() => {
    fetchTickets();
    
    // Cleanup function to clear polling interval when component unmounts
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, []); // Empty dependency array to run only once on mount

  useEffect(() => {
    if (tickets.length > 0) {
      // Group tickets by issue type
      const grouped: Record<string, Ticket[]> = {};
      
      tickets.forEach(ticket => {
        if (!grouped[ticket.issue]) {
          grouped[ticket.issue] = [];
        }
        grouped[ticket.issue].push(ticket);
      });
      
      // Sort each group by timestamp (newest first)
      Object.keys(grouped).forEach(issueType => {
        grouped[issueType].sort((a, b) => 
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      });
      
      setGroupedTickets(grouped);
    }
  }, [tickets]);

  // Effect to handle selected ticket changes
  useEffect(() => {
    if (selectedTicket !== null) {
      // Start polling for the selected ticket
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
      startPolling(selectedTicket);
    } else {
      // Clear polling when no ticket is selected
      if (pollingInterval) {
        clearInterval(pollingInterval);
        setPollingInterval(null);
      }
    }
  }, [selectedTicket, pollingInterval]);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/admin/tickets`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch tickets');
      }
      const data = await response.json();
      setTickets(data);
    } catch (err) {
      setError('Error fetching tickets: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (ticketId: number) => {
    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/tickets/${ticketId}/messages`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch messages');
      }
      const data = await response.json();
      console.log('[TicketPanel] Fetched messages:', data);
      console.log('[TicketPanel] First message sender_type:', data[0]?.sender_type);
      setMessages(prev => ({
        ...prev,
        [ticketId]: data
      }));
    } catch (err) {
      setError('Error fetching messages: ' + (err as Error).message);
    }
  };

  const updateTicketStatus = async (ticketId: number, newStatus: string) => {
    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/admin/tickets/${ticketId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update ticket');
      }
      
      // Update the ticket in the local state
      setTickets(tickets.map(ticket => 
        ticket.id === ticketId ? { ...ticket, status: newStatus } : ticket
      ));
    } catch (err) {
      setError('Error updating ticket: ' + (err as Error).message);
    }
  };

  const sendMessage = async (ticketId: number) => {
    const content = newMessage[ticketId];
    const file = selectedFiles[ticketId];
    if ((!content || content.trim() === '') && !file) return;

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const token = localStorage.getItem('token');

      // Use FormData to handle both text and file uploads
      const formData = new FormData();
      formData.append('content', content || '');
      if (file) {
        formData.append('file', file);
      }

      const response = await fetch(`${backendUrl}/api/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to send message');
      }

      // Clear the input fields
      setNewMessage(prev => ({
        ...prev,
        [ticketId]: ''
      }));
      setSelectedFiles(prev => ({
        ...prev,
        [ticketId]: null
      }));
      if (fileInputRefs.current[ticketId]) {
        fileInputRefs.current[ticketId]!.value = '';
      }

      // Refresh messages
      await fetchMessages(ticketId);
      // Restart the polling interval to ensure it continues after sending
      if (pollingInterval) {
        clearInterval(pollingInterval);
        setPollingInterval(null);
      }
      startPolling(ticketId);
    } catch (err) {
      setError('Error sending message: ' + (err as Error).message);
    }
  };

  const handleFileSelect = (ticketId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      // Check file size (50MB limit)
      if (file.size > 50 * 1024 * 1024) {
        setError('File size must be less than 50MB');
        return;
      }
      setSelectedFiles(prev => ({
        ...prev,
        [ticketId]: file
      }));
      setError(null);
    }
  };

  // Function to start polling for new messages
  const startPolling = (ticketId: number) => {
    // Clear any existing polling
    if (pollingInterval) {
      clearInterval(pollingInterval);
    }

    // Set up new polling interval to check for new messages every 5 seconds
    const interval = setInterval(async () => {
      if (selectedTicket === ticketId) { // Only poll if this ticket is still selected
        try {
          const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
          const token = localStorage.getItem('token');
          const response = await fetch(`${backendUrl}/api/tickets/${ticketId}/messages`, {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });

          if (response.ok) {
            const data = await response.json();
            setMessages(prev => ({
              ...prev,
              [ticketId]: data
            }));
          }
        } catch (err) {
          console.error('Error polling for new messages:', err);
        }
      } else {
        // If this ticket is no longer expanded, stop polling
        clearInterval(interval);
      }
    }, 5000); // Poll every 5 seconds

    setPollingInterval(interval);
  };

  // Delete a message
  const deleteMessage = async (messageId: number, ticketId: number) => {
    if (!window.confirm('Are you sure you want to delete this message?')) {
      return;
    }

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/admin/messages/${messageId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to delete message');
      }

      // Refresh messages
      await fetchMessages(ticketId);
    } catch (err) {
      setError('Error deleting message: ' + (err as Error).message);
    }
  };

  // Delete a ticket
  const deleteTicket = async (ticketId: number) => {
    if (!window.confirm('Are you sure you want to delete this ticket? This will also delete all associated messages.')) {
      return;
    }

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/admin/tickets/${ticketId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to delete ticket');
      }

      // Clear selected ticket
      setSelectedTicket(null);

      // Refresh tickets list
      await fetchTickets();
    } catch (err) {
      setError('Error deleting ticket: ' + (err as Error).message);
    }
  };



  if (loading) return <div className="ticket-panel-loading">Loading tickets...</div>;
  if (error) return <div className="ticket-panel-error">{error}</div>;

  return (
    <div className="ticket-panel telegram-layout">
      <div className="sidebar">
        <h2>Tickets</h2>
        
        {/* Issue Type Groups */}
        {Object.keys(groupedTickets).map(issueType => (
          <div key={issueType} className="ticket-group">
            <div 
              className={`group-header ${selectedGroup === issueType ? 'active' : ''}`}
              onClick={() => setSelectedGroup(issueType === selectedGroup ? null : issueType)}
            >
              <span className="group-name">{issueType}</span>
              <span className="group-count">{groupedTickets[issueType].length}</span>
            </div>
            
            {selectedGroup === issueType && (
              <div className="ticket-list">
                {groupedTickets[issueType].map(ticket => (
                  <div 
                    key={ticket.id} 
                    className={`ticket-item ${selectedTicket === ticket.id ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedTicket(ticket.id);
                      fetchMessages(ticket.id);
                    }}
                  >
                    <div className="ticket-info">
                      <div className="ticket-id">#{ticket.id}</div>
                      <div className="ticket-date">{new Date(ticket.timestamp).toLocaleDateString()}</div>
                    </div>
                    <div className="ticket-meta">
                      <div className={`ticket-status ${ticket.status.toLowerCase()}`}>
                        {ticket.status}
                      </div>
                      <div className="ticket-priority priority-{ticket.priority.toLowerCase()}">
                        {ticket.priority}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      
      <div className="chat-area">
        {selectedTicket ? (
          <>
            {/* Chat Header */}
            <div className="chat-header">
              <div className="chat-ticket-info">
                <h3>{tickets.find(t => t.id === selectedTicket)?.user_name || `User ${tickets.find(t => t.id === selectedTicket)?.account || 'ID'}`}</h3>
                <div className="ticket-details-small">
                  <span className="ticket-id-small">Ticket #{selectedTicket}</span>
                  <span className="chat-ticket-status">
                    {tickets.find(t => t.id === selectedTicket)?.status}
                  </span>
                </div>
              </div>
              <div className="chat-actions">
                <select
                  value={tickets.find(t => t.id === selectedTicket)?.status || 'Pending'}
                  onChange={(e) => {
                    const ticket = tickets.find(t => t.id === selectedTicket);
                    if (ticket) updateTicketStatus(ticket.id, e.target.value);
                  }}
                  className="status-select"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
                <button
                  className="delete-ticket-btn"
                  onClick={() => deleteTicket(selectedTicket)}
                  title="Delete ticket"
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
            
            {/* Messages Container */}
            <div className="messages-container">
              {messages[selectedTicket]?.length ? (
                messages[selectedTicket].map((message) => {
                  console.log('[TicketPanel] Rendering message:', message.id, 'sender_type:', message.sender_type, 'type:', typeof message.sender_type);
                  return (
                  <div
                    key={message.id}
                    className={`message ${message.sender_type === 'admin' ? 'admin-message' : 'user-message'}`}
                  >
                    <div className="message-header">
                      <span className="sender">{message.sender_type === 'admin' ? 'Admin' : (tickets.find(t => t.id === selectedTicket)?.user_name || 'User')}</span>
                      <div className="message-header-actions">
                        <span className="timestamp">{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <button
                          className="delete-message-btn"
                          onClick={() => deleteMessage(message.id, selectedTicket)}
                          title="Delete message"
                        >
                          🗑️
                        </button>
                      </div>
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
                                Download: {message.file_url.split('/').pop()}
                              </a>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  );
                })
              ) : (
                <p>No messages yet. Start the conversation!</p>
              )}
            </div>
            
            {/* Message Input */}
            <div className="message-input-container">
              <div className="message-input-wrapper">
                <textarea
                  value={newMessage[selectedTicket] || ''}
                  onChange={(e) => setNewMessage(prev => ({
                    ...prev,
                    [selectedTicket]: e.target.value
                  }))}
                  placeholder="Type your message here..."
                  className="message-input"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(selectedTicket);
                    }
                  }}
                />
                {selectedFiles[selectedTicket] && (
                  <div className="file-preview">
                    📎 {selectedFiles[selectedTicket]?.name}
                    <button
                      className="remove-file-btn"
                      onClick={() => {
                        setSelectedFiles(prev => ({
                          ...prev,
                          [selectedTicket]: null
                        }));
                        if (fileInputRefs.current[selectedTicket]) {
                          fileInputRefs.current[selectedTicket]!.value = '';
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
                  ref={(el) => { fileInputRefs.current[selectedTicket] = el; }}
                  onChange={(e) => handleFileSelect(selectedTicket, e)}
                  accept="image/*,video/*"
                  style={{ display: 'none' }}
                />
                <button
                  className="attach-file-btn"
                  onClick={() => fileInputRefs.current[selectedTicket]?.click()}
                  title="Attach image or video"
                >
                  📎
                </button>
                <button
                  onClick={() => sendMessage(selectedTicket)}
                  className="send-message-btn"
                >
                  Send
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-chat">
            <h3>Select a ticket to start chatting</h3>
            <p>Choose a ticket from the sidebar to view and respond to messages</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TicketPanel;