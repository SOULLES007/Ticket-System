/**
 * AdminDashboard Component
 *
 * A clean, optimized admin interface for managing support tickets.
 *
 * Key Features:
 * - Left sidebar: Ticket list with search, filter, and pagination (50 per page)
 * - Right panel: Chat interface with retractable ticket details
 * - Smart auto-scroll: Only scrolls to new messages if user is at bottom
 * - Real-time updates: 15s polling for tickets, 5s for messages
 * - Mobile-friendly: Hamburger menu with sliding sidebar
 * - Retractable details panel: Maximize screen space for chat
 * - Touch-friendly: 44px minimum button sizes
 *
 * Layout: Two-column (30% sidebar | 70% chat) on desktop, stacked on mobile
 * Theme: Gruvbox dark with WCAG AA contrast
 * Performance: Optimized for 1000+ daily users with pagination and smart polling
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import './AdminDashboard.css';

// Types
interface DecodedToken {
  id: number;
  username: string;
  role: string;
}

interface Ticket {
  id: number;
  ticket_uid: string;
  issue: string;
  account: string;
  status: string;
  priority: string;
  assigned_to: number | null;
  created_at: string;
  updated_at: string;
  user_id: number;
  unread_count?: number;
  last_message?: string;
  last_message_time?: string;
}

interface Message {
  id: number;
  ticket_id: number;
  sender_id: number;
  content: string;
  file_url: string | null;
  created_at: string;
  read_status: number;
  sender_username?: string;
  sender_role?: string;
}

interface User {
  id: number;
  username: string;
  role: string;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auth state
  const [currentUser, setCurrentUser] = useState<DecodedToken | null>(null);

  // Ticket list state
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filteredTickets, setFilteredTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [ticketsLoading, setTicketsLoading] = useState(true);

  // Pagination state (for handling 1000+ tickets efficiently)
  const [currentPage, setCurrentPage] = useState(1);
  const [ticketsPerPage] = useState(50); // Show 50 tickets per page

  // Message state
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageContent, setMessageContent] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  // Staff list for assignment
  const [staffList, setStaffList] = useState<User[]>([]);

  // Polling intervals
  const ticketPollInterval = useRef<NodeJS.Timeout | null>(null);
  const messagePollInterval = useRef<NodeJS.Timeout | null>(null);

  // Tab visibility state for optimizing polling
  const [isTabVisible, setIsTabVisible] = useState(true);

  // Sidebar state for mobile
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Ticket details panel state
  const [detailsPanelOpen, setDetailsPanelOpen] = useState(false);

  /**
   * Handle tab visibility to optimize API polling
   * Pauses polling when tab is not visible to reduce server load
   */
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(!document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  /**
   * Initialize: Check authentication and load user info
   */
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    try {
      const decoded: DecodedToken = jwtDecode(token);
      setCurrentUser(decoded);
      console.log('[AdminDashboard] Logged in as:', decoded.username, '| Role:', decoded.role);
    } catch (error) {
      console.error('[AdminDashboard] Token decode error:', error);
      navigate('/admin/login');
    }
  }, [navigate]);

  /**
   * Load tickets from backend
   * Optimized: Fetches all tickets but uses client-side pagination
   */
  const loadTickets = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await fetch('/api/admin/tickets', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`[AdminDashboard] Loaded ${data.tickets.length} tickets`);

        // Sort by most recent activity (updated_at)
        const sortedTickets = data.tickets.sort((a: Ticket, b: Ticket) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        );

        setTickets(sortedTickets);
        setFilteredTickets(sortedTickets);
      } else if (response.status === 401) {
        console.log('[AdminDashboard] Unauthorized, redirecting to login');
        navigate('/admin/login');
      }
    } catch (error) {
      console.error('[AdminDashboard] Error loading tickets:', error);
    } finally {
      setTicketsLoading(false);
    }
  }, [navigate]);

  /**
   * Load messages for selected ticket
   */
  const loadMessages = useCallback(async (ticketId: number) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setMessagesLoading(true);

    try {
      const response = await fetch(`/api/tickets/${ticketId}/messages`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Backend now returns messages array directly
        const messagesArray = Array.isArray(data) ? data : (data.messages || []);
        setMessages(messagesArray);
        console.log(`[AdminDashboard] Loaded ${messagesArray.length} messages for ticket ${ticketId}`);
      }
    } catch (error) {
      console.error('[AdminDashboard] Error loading messages:', error);
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  /**
   * Load staff list for assignment dropdown
   */
  const loadStaffList = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await fetch('/api/admin/staff', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setStaffList(data.staff || []);
      }
    } catch (error) {
      console.error('[AdminDashboard] Error loading staff list:', error);
    }
  }, []);

  /**
   * Initial load
   */
  useEffect(() => {
    if (currentUser) {
      loadTickets();
      loadStaffList();
    }
  }, [currentUser, loadTickets, loadStaffList]);

  /**
   * Setup polling for ticket list updates
   * Optimized: Longer interval (20s) to reduce server load, pauses when tab inactive
   */
  useEffect(() => {
    if (!currentUser || !isTabVisible) return;

    ticketPollInterval.current = setInterval(() => {
      if (isTabVisible) {
        loadTickets();
      }
    }, 20000); // Poll every 20 seconds (increased from 15s)

    return () => {
      if (ticketPollInterval.current) {
        clearInterval(ticketPollInterval.current);
      }
    };
  }, [currentUser, isTabVisible, loadTickets]);

  /**
   * Setup polling for messages when ticket is selected
   * Optimized: Shorter interval (7s) for active conversations, pauses when tab inactive
   */
  useEffect(() => {
    if (selectedTicket && isTabVisible) {
      loadMessages(selectedTicket.id);

      messagePollInterval.current = setInterval(() => {
        if (isTabVisible) {
          loadMessages(selectedTicket.id);
        }
      }, 7000); // Poll every 7 seconds (increased from 5s)

      return () => {
        if (messagePollInterval.current) {
          clearInterval(messagePollInterval.current);
        }
      };
    }
  }, [selectedTicket, isTabVisible, loadMessages]);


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

  /**
   * Handle search and filter
   */
  useEffect(() => {
    let filtered = tickets;

    // Status filter
    if (statusFilter !== 'All') {
      filtered = filtered.filter(ticket => ticket.status === statusFilter);
    }

    // Search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(ticket =>
        ticket.ticket_uid.toLowerCase().includes(query) ||
        ticket.issue.toLowerCase().includes(query) ||
        ticket.account.toLowerCase().includes(query)
      );
    }

    setFilteredTickets(filtered);
    setCurrentPage(1); // Reset to first page on filter change
  }, [tickets, searchQuery, statusFilter]);

  /**
   * Pagination calculations
   */
  const indexOfLastTicket = currentPage * ticketsPerPage;
  const indexOfFirstTicket = indexOfLastTicket - ticketsPerPage;
  const currentTickets = filteredTickets.slice(indexOfFirstTicket, indexOfLastTicket);
  const totalPages = Math.ceil(filteredTickets.length / ticketsPerPage);

  /**
   * Handle ticket selection
   */
  const handleTicketSelect = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setMessages([]);
    setSidebarOpen(false); // Close sidebar on mobile when ticket is selected
    console.log('[AdminDashboard] Selected ticket:', ticket.ticket_uid);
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

  /**
   * Generic ticket update handler - reduces code duplication
   */
  const updateTicketField = async (field: string, value: string | number) => {
    if (!selectedTicket) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await fetch(`/api/admin/tickets/${selectedTicket.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ [field]: value }),
      });

      if (response.ok) {
        console.log(`[AdminDashboard] Updated ${field} to:`, value);
        setSelectedTicket({ ...selectedTicket, [field]: value });
        loadTickets(); // Refresh ticket list
      }
    } catch (error) {
      console.error(`[AdminDashboard] Error updating ${field}:`, error);
    }
  };

  // Specific handlers that use the generic update function
  const handleStatusUpdate = (newStatus: string) => updateTicketField('status', newStatus);
  const handlePriorityUpdate = (newPriority: string) => updateTicketField('priority', newPriority);
  const handleAssignment = (staffId: number) => updateTicketField('assigned_to', staffId);

  /**
   * Handle send message
   */
  const handleSendMessage = async () => {
    if (!selectedTicket || (!messageContent.trim() && !selectedFile)) return;

    setSendingMessage(true);
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const formData = new FormData();
      formData.append('content', messageContent.trim());
      if (selectedFile) {
        formData.append('file', selectedFile);
      }

      const response = await fetch(`/api/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (response.ok) {
        console.log('[AdminDashboard] Message sent successfully');
        setMessageContent('');
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        // Refresh messages immediately after sending
        await loadMessages(selectedTicket.id);
      }
    } catch (error) {
      console.error('[AdminDashboard] Error sending message:', error);
    } finally {
      setSendingMessage(false);
    }
  };

  /**
   * Handle file selection
   */
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (max 50MB)
      if (file.size > 50 * 1024 * 1024) {
        alert('File size must be less than 50MB');
        return;
      }
      setSelectedFile(file);
      console.log('[AdminDashboard] File selected:', file.name);
    }
  };

  /**
   * Handle logout
   */
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    console.log('[AdminDashboard] Logged out');
    navigate('/admin/login');
  };

  // ========== HELPER FUNCTIONS ==========

  /**
   * Format timestamp to human-readable relative time
   */
  const formatTime = (timestamp: string): string => {
    if (!timestamp) return 'Unknown';

    const date = new Date(timestamp);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      return 'Unknown';
    }

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  /**
   * Get CSS class for status badge
   */
  const getStatusColor = (status: string): string => {
    const statusMap: Record<string, string> = {
      'Pending': 'status-pending',
      'In Progress': 'status-in-progress',
      'Resolved': 'status-resolved',
      'Closed': 'status-closed',
    };
    return statusMap[status] || '';
  };

  /**
   * Get CSS class for priority badge
   */
  const getPriorityColor = (priority: string): string => {
    const priorityMap: Record<string, string> = {
      'High': 'priority-high',
      'Medium': 'priority-medium',
      'Low': 'priority-low',
    };
    return priorityMap[priority] || '';
  };

  return (
    <div className="admin-dashboard">
      {/* Header */}
      <div className="admin-header">
        <button className="hamburger-menu" onClick={toggleSidebar} aria-label="Toggle menu">
          ☰
        </button>
        <div className="header-left">
          <h1>🎫 BONUS BHAI Admin</h1>
          <span className="ticket-count">{filteredTickets.length} tickets</span>
        </div>
        <div className="header-right">
          <span className="user-info">👤 {currentUser?.username}</span>
          <span className="user-role">({currentUser?.role})</span>
          <button className="logout-btn" onClick={handleLogout}>Logout</button>
        </div>
      </div>

      <div className="dashboard-content">
        {/* Sidebar overlay for mobile */}
        <div
          className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
          onClick={closeSidebar}
        />

        {/* LEFT SIDEBAR: Ticket List */}
        <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          {/* Search and filters */}
          <div className="sidebar-header">
            <input
              type="text"
              className="search-input"
              placeholder="🔍 Search tickets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          {/* Ticket list */}
          <div className="ticket-list">
            {ticketsLoading ? (
              <div className="loading-state">Loading tickets...</div>
            ) : currentTickets.length === 0 ? (
              <div className="empty-state">No tickets found</div>
            ) : (
              currentTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className={`ticket-item ${selectedTicket?.id === ticket.id ? 'active' : ''}`}
                  onClick={() => handleTicketSelect(ticket)}
                >
                  <div className="ticket-item-header">
                    <span className="ticket-uid">{ticket.ticket_uid}</span>
                    <span className="ticket-time">{formatTime(ticket.updated_at)}</span>
                  </div>
                  <div className="ticket-issue">{ticket.issue}</div>
                  <div className="ticket-account">Account: {ticket.account}</div>
                  <div className="ticket-item-footer">
                    <span className={`status-badge ${getStatusColor(ticket.status)}`}>
                      {ticket.status}
                    </span>
                    {ticket.priority && (
                      <span className={`priority-badge ${getPriorityColor(ticket.priority)}`}>
                        {ticket.priority}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
              >
                ← Prev
              </button>
              <span>Page {currentPage} of {totalPages}</span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
              >
                Next →
              </button>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Chat Area */}
        <div className="chat-area">
          {!selectedTicket ? (
            <div className="no-ticket-selected">
              <div className="placeholder-icon">💬</div>
              <h2>Select a ticket to view conversation</h2>
              <p>Choose a ticket from the left sidebar to start managing it</p>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="chat-header">
                <div className="chat-header-left">
                  <h2>{selectedTicket.ticket_uid}</h2>
                  <span className="chat-issue">{selectedTicket.issue}</span>
                </div>
                <div className="chat-header-right">
                  <span className={`status-badge ${getStatusColor(selectedTicket.status)}`}>
                    {selectedTicket.status}
                  </span>
                </div>
              </div>

              {/* Ticket details panel - Retractable */}
              <div className={`ticket-details ${detailsPanelOpen ? 'open' : 'collapsed'}`}>
                <button
                  className="toggle-details-btn"
                  onClick={() => setDetailsPanelOpen(!detailsPanelOpen)}
                  aria-label={detailsPanelOpen ? 'Collapse details' : 'Expand details'}
                >
                  {detailsPanelOpen ? '▲ Hide Details' : '▼ Show Details'}
                </button>
                {detailsPanelOpen && (
                  <div className="details-content">
                    <div className="detail-group">
                      <label>Status:</label>
                      <select
                        value={selectedTicket.status}
                        onChange={(e) => handleStatusUpdate(e.target.value)}
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>
                    <div className="detail-group">
                      <label>Priority:</label>
                      <select
                        value={selectedTicket.priority || 'Medium'}
                        onChange={(e) => handlePriorityUpdate(e.target.value)}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </div>
                    <div className="detail-group">
                      <label>Assign:</label>
                      <select
                        value={selectedTicket.assigned_to || ''}
                        onChange={(e) => handleAssignment(Number(e.target.value))}
                      >
                        <option value="">Unassigned</option>
                        {staffList.map(staff => (
                          <option key={staff.id} value={staff.id}>{staff.username}</option>
                        ))}
                      </select>
                    </div>
                    <div className="detail-group">
                      <label>Account:</label>
                      <span className="detail-value">{selectedTicket.account}</span>
                    </div>
                    <div className="detail-group">
                      <label>Created:</label>
                      <span className="detail-value">{formatTime(selectedTicket.created_at)}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Messages thread */}
              <div className="messages-thread">
                {messagesLoading && messages.length === 0 ? (
                  <div className="loading-state">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="empty-state">No messages yet. Start the conversation!</div>
                ) : (
                  messages.map((message) => {
                    // Check if message is from admin (staff/owner)
                    const isAdmin = message.sender_role === 'staff' || message.sender_role === 'owner';
                    const senderName = message.sender_username || (isAdmin ? 'Admin' : 'User');

                    return (
                      <div
                        key={message.id}
                        className={`message ${isAdmin ? 'message-admin' : 'message-user'}`}
                      >
                        <div className="message-header">
                          <span className="message-sender">
                            {isAdmin ? '🤖 Admin' : '👤 User'} - {senderName}
                          </span>
                          <span className="message-time">{formatTime(message.created_at)}</span>
                        </div>
                        <div className="message-content">
                          {message.content}
                          {message.file_url && (
                            <div className="message-attachment">
                              {message.file_url.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i) ? (
                                <img src={message.file_url} alt="attachment" />
                              ) : message.file_url.match(/\.(mp4|webm|ogg|mov)$/i) ? (
                                <video src={message.file_url} controls />
                              ) : (
                                <a href={message.file_url} target="_blank" rel="noopener noreferrer">
                                  📎 View attachment
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message input */}
              <div className="message-input-area">
                <div className="input-wrapper">
                  <input
                    type="text"
                    className="message-input"
                    placeholder="Type your message..."
                    value={messageContent}
                    onChange={(e) => setMessageContent(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    disabled={sendingMessage}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    id="file-upload"
                    accept="image/*,video/*"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                  />
                  <button
                    className="attach-btn"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sendingMessage}
                    title="Attach file"
                  >
                    📎
                  </button>
                  <button
                    className="send-btn"
                    onClick={handleSendMessage}
                    disabled={sendingMessage || (!messageContent.trim() && !selectedFile)}
                  >
                    {sendingMessage ? '...' : 'Send'}
                  </button>
                </div>
                {selectedFile && (
                  <div className="file-preview">
                    <span>📄 {selectedFile.name}</span>
                    <button onClick={() => setSelectedFile(null)}>✕</button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
