import React, { useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import './UserTicketMessages.css';

interface Message {
  id: number;
  ticketId: number;
  sender: string;
  content: string;
  file_url?: string;
  timestamp: string;
  read: boolean;
}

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

const UserTicketMessages: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);
  const [messages, setMessages] = useState<Record<number, Message[]>>({});
  const [newMessage, setNewMessage] = useState<Record<number, string>>({});
  const [fileInputs, setFileInputs] = useState<Record<number, File | null>>({});
  const [accountSearch, setAccountSearch] = useState<string>(''); // For staff/owner to search
  const [userRole, setUserRole] = useState<string>(''); // Store user role
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);  // For real-time updates

  // Effect for initial load and token decoding
  useEffect(() => {
    // Get user role from token
    const token = localStorage.getItem('token');
    if (token) {
      try {
        // Use jwtDecode to parse the token
        const decodedToken: any = jwtDecode(token);
        setUserRole(decodedToken.role);
        
        // If user is client, fetch their tickets directly
        if (decodedToken.role === 'client') {
          fetchUserTickets('');
        }
      } catch (e) {
        console.error('Error decoding token:', e);
      }
    }
    
    // Cleanup function to clear polling interval when component unmounts
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, []);

  // Setup polling when a ticket is selected
  useEffect(() => {
    if (selectedTicket) {
      // Start polling for messages every 5 seconds
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
      
      const interval = setInterval(async () => {
        if (selectedTicket) { // Only poll if ticket is still selected
          try {
            const token = localStorage.getItem('token');
            const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
            const response = await fetch(`${backendUrl}/api/tickets/${selectedTicket}/messages`, {
              headers: {
                'Authorization': `Bearer ${token}`
              }
            });
            
            if (response.ok) {
              const data = await response.json();
              setMessages(prev => ({
                ...prev,
                [selectedTicket]: data.messages || data // Handle different response formats
              }));
            }
          } catch (err) {
            console.error('Error polling for new messages:', err);
          }
        } else {
          // If no ticket is selected, clear the interval
          if (pollingInterval) {
            clearInterval(pollingInterval);
          }
        }
      }, 5000); // Poll every 5 seconds
      
      setPollingInterval(interval);
    }
    
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [selectedTicket]);

  // Effect to handle message updates for selected ticket
  useEffect(() => {
    if (selectedTicket && messages[selectedTicket]) {
      // Update the ticket's status if the latest message changed something
      setTickets(prevTickets => 
        prevTickets.map(ticket => {
          if (ticket.id === selectedTicket) {
            // If the ticket's status or other properties might have changed, update them
            const latestMessage = messages[selectedTicket][messages[selectedTicket].length - 1];
            return {
              ...ticket,
              lastUpdated: latestMessage ? latestMessage.timestamp : ticket.lastUpdated
            };
          }
          return ticket;
        })
      );
    }
  }, [messages, selectedTicket]);

  // Fetch tickets when accountSearch changes (for staff/owner)
  useEffect(() => {
    if (userRole !== 'client' && accountSearch) {
      fetchUserTickets(accountSearch);
    }
  }, [accountSearch, userRole]);

  const fetchUserTickets = async (accountParam: string = '') => {
    try {
      setLoading(true);
      // In a real app, this would be authenticated
      const token = localStorage.getItem('token');
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      
      let url = `${backendUrl}/api/fetch_issues`;
      if (accountParam) {
        url += `?account_id=${encodeURIComponent(accountParam)}`;
      }
      
      const response = await fetch(url, {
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
      const token = localStorage.getItem('token');
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      const response = await fetch(`${backendUrl}/api/tickets/${ticketId}/messages`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch messages');
      }
      const data = await response.json();
      setMessages(prev => ({
        ...prev,
        [ticketId]: data
      }));
    } catch (err) {
      setError('Error fetching messages: ' + (err as Error).message);
    }
  };

  const sendMessage = async (ticketId: number, file: File | null = null) => {
    const content = newMessage[ticketId];
    if (!content && !file) return;

    try {
      const token = localStorage.getItem('token');
      const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
      
      const formData = new FormData();
      if (content) {
        formData.append('content', content);
      }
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
        // Try to get error details from response
        let errorMsg = 'Failed to send message';
        try {
          const errorData = await response.json();
          errorMsg = errorData.message || errorMsg;
        } catch (parseError) {
          // If response is not JSON, use generic message
          errorMsg = `HTTP Error: ${response.status} ${response.statusText}`;
        }
        throw new Error(errorMsg);
      }
      
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message || 'Failed to send message');
      }
      
      // Clear the input field
      setNewMessage(prev => ({
        ...prev,
        [ticketId]: ''
      }));
      
      // Reset file input
      setFileInputs(prev => ({
        ...prev,
        [ticketId]: null
      }));
      
      // Refresh messages
      await fetchMessages(ticketId);
    } catch (err) {
      setError('Error sending message: ' + (err as Error).message);
      console.error('Error sending message:', err);
    }
  };



  const selectTicket = async (ticketId: number) => {
    setSelectedTicket(ticketId);
    // Fetch messages when selecting a ticket
    await fetchMessages(ticketId);
  };

  if (loading) return <div className="user-tickets-loading">Loading tickets...</div>;
  if (error) return <div className="user-tickets-error">{error}</div>;

  return (
    <div className="user-ticket-messages">
      <h2>{userRole === 'client' ? 'My Tickets' : 'Search Tickets'}</h2>
      <div className="user-tickets-container">
        {/* Only show search field for non-clients */}
        {userRole !== 'client' && (
          <div className="ticket-search-container">
            <div className="form-group">
              <label htmlFor="userAccountSearch">Enter Account ID to search:</label>
              <input 
                type="text" 
                id="userAccountSearch" 
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                placeholder="Enter account ID to view tickets"
              />
              <button 
                className="btn" 
                onClick={() => {
                  if (accountSearch.trim()) {
                    fetchUserTickets(accountSearch);
                  } else {
                    alert('Please enter an account ID');
                  }
                }}
              >
                Search Tickets
              </button>
            </div>
          </div>
        )}
        
        {/* Ticket List */}
        <div className="user-ticket-thread">
          <div className="user-ticket-list">
            <h3>{userRole === 'client' ? 'My Tickets' : 'Tickets'}</h3>
            {tickets.length === 0 ? (
              <p>No tickets found{userRole !== 'client' && accountSearch ? ` for account: ${accountSearch}` : ''}.</p>
            ) : (
              tickets.map(ticket => (
                <div 
                  key={ticket.id} 
                  className={`user-ticket-item ${selectedTicket === ticket.id ? 'selected' : ''}`}
                  onClick={() => selectTicket(ticket.id)}
                >
                  <div className="ticket-overview">
                    <div className="ticket-id">Ticket #{ticket.id}</div>
                    <div className={`ticket-status ${ticket.status.toLowerCase()}`}>
                      {ticket.status}
                    </div>
                  </div>
                  <div className="ticket-issue">{ticket.issue}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Message Thread */}
        <div className="message-thread">
          {selectedTicket ? (
            <>
              <div className="thread-header">
                <h3>Ticket #{selectedTicket} Messages</h3>
                <div className="header-controls">
                  <div className={`ticket-status ${tickets.find(t => t.id === selectedTicket)?.status?.toLowerCase()}`}>
                    {tickets.find(t => t.id === selectedTicket)?.status}
                  </div>
                  <button 
                    onClick={() => fetchMessages(selectedTicket!)}
                    className="refresh-btn"
                    title="Refresh messages"
                  >
                    🔄
                  </button>
                </div>
              </div>
              
              <div className="messages-container">
                {messages[selectedTicket]?.length ? (
                  messages[selectedTicket].map((message) => (
                    <div 
                      key={message.id} 
                      className={`message ${message.sender === 'Admin' ? 'admin-message' : 'user-message'}`}
                    >
                      <div className="message-header">
                        <span className="sender">{message.sender}</span>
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
                  <p>No messages yet for this ticket.</p>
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
                  />
                  <div className="file-input-container">
                    <input
                      type="file"
                      id={`file-input-${selectedTicket}`}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setFileInputs(prev => ({
                          ...prev,
                          [selectedTicket]: file
                        }));
                      }}
                      accept="image/*,video/*,.pdf,.doc,.docx"
                      className="file-input"
                    />
                    <label htmlFor={`file-input-${selectedTicket}`} className="file-input-label">
                      📎
                    </label>
                    {fileInputs[selectedTicket] && (
                      <span className="file-name">
                        {fileInputs[selectedTicket]?.name}
                      </span>
                    )}
                  </div>
                </div>
                <button 
                  onClick={() => {
                    const file = fileInputs[selectedTicket] || null;
                    sendMessage(selectedTicket, file);
                  }}
                  className="send-message-btn"
                >
                  Send
                </button>
              </div>
            </>
          ) : (
            <div className="no-ticket-selected">
              <p>Select a ticket to view and respond to messages</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserTicketMessages;