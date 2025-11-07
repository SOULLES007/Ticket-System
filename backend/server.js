const express = require('express');
const cors = require('cors');
const multer = require('multer');
const bodyParser = require('body-parser');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const validator = require('validator');
const { pool, initializeDatabase, generateTicketUID } = require('./config/db');
const { authenticateToken, authorizeRole } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

// Security: Add helmet for security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));

// Security: Configure CORS properly
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000', 'http://localhost:3001'];

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, same-origin)
    if (!origin) return callback(null, true);

    // Always allow localhost in development or Docker environments
    if (origin.startsWith('http://localhost') ||
        origin.startsWith('http://127.0.0.1') ||
        origin.startsWith('http://0.0.0.0')) {
      return callback(null, true);
    }

    // Check against whitelist for production domains
    if (allowedOrigins.indexOf(origin) === -1) {
      console.log(`CORS blocked origin: ${origin} (Allowed: ${allowedOrigins.join(', ')})`);
      return callback(new Error('CORS policy violation'), false);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Security: Rate limiting for API routes only (not static files)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // Increased to 500 requests per 15 min to handle polling
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for static files
    return req.path.startsWith('/uploads') ||
           req.path.startsWith('/static') ||
           req.path.endsWith('.js') ||
           req.path.endsWith('.css') ||
           req.path.endsWith('.map');
  }
});

// Security: Stricter rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Increased from 5 to 10 for legitimate retries
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply API rate limiter only to /api routes
app.use('/api', apiLimiter);

// Parse JSON bodies with size limits
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Set up multer for file uploads with size limits and file filtering
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

// Define allowed file types
const fileFilter = (req, file, cb) => {
  // Accept images and videos
  const allowedMimes = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'video/mp4', 'video/mpeg', 'video/webm', 'video/ogg', 'video/quicktime'
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image and video files are allowed'), false);
  }
};

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: fileFilter
});

// Create uploads directory if it doesn't exist
const fs = require('fs');
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Initialize database
initializeDatabase().catch(console.error);

// Auth routes with rate limiting
app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { username, email, password, role = 'client' } = req.body;

    // Validate input
    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: 'Username, email, and password are required' });
    }

    // Security: Validate email format
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Invalid email format' });
    }

    // Security: Validate username (alphanumeric, 3-20 chars)
    if (!validator.isAlphanumeric(username) || username.length < 3 || username.length > 20) {
      return res.status(400).json({ success: false, message: 'Username must be 3-20 alphanumeric characters' });
    }

    // Security: Enforce strong password (min 8 chars)
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long' });
    }

    // Security: Validate role
    const validRoles = ['client', 'staff', 'owner'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    // Check if user already exists
    const [existingUsers] = await pool.promise().execute(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({ success: false, message: 'Username or email already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const [result] = await pool.promise().execute(
      'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
      [username, email, hashedPassword, role]
    );

    // Get the created user (without password)
    const [newUser] = await pool.promise().execute(
      'SELECT id, username, email, role, created_at FROM users WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({ 
      success: true, 
      message: 'User registered successfully', 
      user: newUser[0] 
    });
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    // Security: Sanitize input
    const sanitizedUsername = validator.trim(username);

    // Find user by username or email
    const [users] = await pool.promise().execute(
      'SELECT id, username, email, password, role FROM users WHERE username = ? OR email = ?',
      [sanitizedUsername, sanitizedUsername] // Allow login with either username or email
    );

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = users[0];
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET || 'your_jwt_secret_key',
      { expiresIn: '24h' }
    );

    // Return user info and token (without password)
    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.post('/api/auth/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

// Submit a ticket - no authentication required
app.post('/api/submit_issue', upload.any(), async (req, res) => {
  try {
    const { issue, account, amountDeposit, utrNumber, upiid, orderNumber,
            withdrawalOrderNumber, withdrawalAmount, bankName, bankAccountHolder,
            bankAccountNumber, ifscCode, phoneNumber, reasonForChange,
            winingStartPeriodNo, winingEndPeriodNo, consecutiveWinStreak } = req.body;

    // Generate a unique ticket UID
    const ticketUid = generateTicketUID();

    // Create ticket in database (user_id is NULL for unauthenticated submissions)
    const [result] = await pool.promise().execute(
      `INSERT INTO tickets (ticket_uid, user_id, issue, account, priority)
       VALUES (?, NULL, ?, ?, ?)`,
      [ticketUid, issue, account, 'Medium']
    );

    // Handle additional fields based on issue type
    // For now, we'll just return success
    res.status(200).json({
      success: true,
      message: 'Ticket submitted successfully',
      ticketId: result.insertId,
      ticketUid: ticketUid
    });
  } catch (error) {
    console.error('Error submitting ticket:', error);
    res.status(500).json({ success: false, message: 'Failed to submit ticket' });
  }
});

// Endpoint to check ticket status by UID (no authentication required)
app.get('/api/check_ticket_status/:ticketUid', async (req, res) => {
  try {
    const ticketUid = req.params.ticketUid;
    
    const [tickets] = await pool.promise().execute(
      'SELECT t.id, t.ticket_uid, t.issue, t.account, t.status, t.priority, t.created_at as timestamp, u.username as assigned_to FROM tickets t LEFT JOIN users u ON t.assigned_to = u.id WHERE t.ticket_uid = ?',
      [ticketUid]
    );
    
    if (tickets.length === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
    
    res.status(200).json(tickets[0]); // Return the first match (should be unique)
  } catch (error) {
    console.error('Error fetching ticket by UID:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch ticket' });
  }
});

// Endpoint to get messages for a ticket by UID (no authentication required)
app.get('/api/check_ticket_status/:ticketUid/messages', async (req, res) => {
  try {
    const ticketUid = req.params.ticketUid;

    // First get the ticket ID using the UID
    const [tickets] = await pool.promise().execute(
      'SELECT id FROM tickets WHERE ticket_uid = ?',
      [ticketUid]
    );

    if (tickets.length === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    const ticketId = tickets[0].id;

    // Now fetch messages for this ticket ID with proper sender_type
    const [messages] = await pool.promise().execute(`
      SELECT m.id, m.ticket_id, m.content, m.file_url, m.created_at as timestamp,
      CASE
        WHEN u.role = 'staff' OR u.role = 'owner' THEN 'Admin'
        WHEN u.username IS NOT NULL THEN u.username
        ELSE 'User'
      END as sender,
      CASE
        WHEN u.role = 'staff' OR u.role = 'owner' THEN 'admin'
        ELSE 'user'
      END as sender_type
      FROM messages m
      LEFT JOIN users u ON m.sender_id = u.id
      WHERE m.ticket_id = ?
      ORDER BY m.created_at ASC
    `, [ticketId]);

    res.status(200).json(messages);
  } catch (error) {
    console.error('Error fetching messages by ticket UID:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch messages' });
  }
});

// Endpoint to send a message to a ticket by UID (requires authentication)
app.post('/api/check_ticket_status/:ticketUid/messages', upload.any(), async (req, res) => {
  try {
    const ticketUid = req.params.ticketUid;
    let { content } = req.body;

    // Security: Sanitize content to prevent XSS
    if (content) {
      content = validator.escape(content);
      // Limit content length
      if (content.length > 5000) {
        return res.status(400).json({ success: false, message: 'Message content is too long (max 5000 characters)' });
      }
    }

    // First get the ticket ID using the UID
    const [tickets] = await pool.promise().execute(
      'SELECT id FROM tickets WHERE ticket_uid = ?',
      [ticketUid]
    );

    if (tickets.length === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    const ticketId = tickets[0].id;

    let fileUrl = null;
    if (req.files && req.files.length > 0) {
      fileUrl = `/uploads/${req.files[0].filename}`;
    }

    // Content can be empty if sending a file
    if (!content && !fileUrl) {
      return res.status(400).json({ success: false, message: 'Message content or file is required' });
    }

    try {
      // sender_id is NULL for unauthenticated messages
      const [result] = await pool.promise().execute(
        'INSERT INTO messages (ticket_id, sender_id, content, file_url) VALUES (?, NULL, ?, ?)',
        [ticketId, content || '', fileUrl]
      );
    } catch (insertError) {
      if (insertError.code === 'ER_BAD_FIELD_ERROR' && insertError.sqlMessage.includes('file_url')) {
        // If file_url column doesn't exist, insert without it
        await pool.promise().execute(
          'INSERT INTO messages (ticket_id, sender_id, content) VALUES (?, NULL, ?)',
          [ticketId, content || '']
        );
      } else {
        console.error('Database error when inserting message:', insertError);
        return res.status(500).json({ success: false, message: 'Failed to save message' });
      }
    }

    res.status(200).json({ success: true, message: 'Message sent successfully' });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ success: false, message: 'Failed to send message' });
  }
});

// Fetch tickets for a specific account - now requires authentication
app.get('/api/fetch_issues', authenticateToken, async (req, res) => {
  try {
    const { account_id, issue_type } = req.query;
    
    // Check if user is trying to access their own tickets or is authorized to access any
    let query = 'SELECT t.id, t.ticket_uid, t.issue, t.account, t.status, t.priority, t.created_at as timestamp FROM tickets t';
    let params = [];
    
    if (req.user.role === 'client') {
      // Clients can only see their own tickets
      query += ' WHERE t.user_id = ?';
      params.push(req.user.id);
      
      if (account_id) {
        query += ' AND t.account = ?';
        params.push(account_id);
      }
    } else {
      // Staff and owner can see tickets for specified account
      query += ' WHERE t.account = ?';
      params.push(account_id);
    }
    
    if (issue_type) {
      query += ' AND t.issue = ?';
      params.push(issue_type);
    }
    
    query += ' ORDER BY t.created_at DESC';
    
    const [tickets] = await pool.promise().execute(query, params);
    
    res.status(200).json(tickets);
  } catch (error) {
    console.error('Error fetching tickets:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tickets' });
  }
});

// Admin endpoint to get all tickets - requires staff or owner role
app.get('/api/admin/tickets', authenticateToken, authorizeRole(['staff', 'owner']), async (req, res) => {
  try {
    const [tickets] = await pool.promise().execute(`
      SELECT t.id, t.ticket_uid, t.issue, t.account, t.status, t.priority,
             t.created_at, t.updated_at, t.assigned_to, t.user_id
      FROM tickets t
      ORDER BY t.updated_at DESC
    `);
    res.status(200).json({ tickets });
  } catch (error) {
    console.error('Error fetching all tickets:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tickets' });
  }
});

// Admin endpoint to get staff list for assignment - requires staff or owner role
app.get('/api/admin/staff', authenticateToken, authorizeRole(['staff', 'owner']), async (req, res) => {
  try {
    const [staff] = await pool.promise().execute(`
      SELECT id, username, role
      FROM users
      WHERE role IN ('staff', 'owner')
      ORDER BY username ASC
    `);
    res.status(200).json({ staff });
  } catch (error) {
    console.error('Error fetching staff list:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch staff list' });
  }
});

// Admin endpoint to update ticket status, priority, or assignment - requires staff or owner role
app.put('/api/admin/tickets/:id', authenticateToken, authorizeRole(['staff', 'owner']), async (req, res) => {
  try {
    const ticketId = req.params.id;
    const { status, priority, assigned_to } = req.body;

    // Build dynamic update query based on provided fields
    let updates = [];
    let params = [];

    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (priority !== undefined) {
      updates.push('priority = ?');
      params.push(priority);
    }

    if (assigned_to !== undefined) {
      updates.push('assigned_to = ?');
      params.push(assigned_to);
    }

    // Always update the updated_at timestamp
    updates.push('updated_at = CURRENT_TIMESTAMP');

    if (updates.length === 1) { // Only updated_at
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    params.push(ticketId);

    const [result] = await pool.promise().execute(
      `UPDATE tickets SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    res.status(200).json({ success: true, message: 'Ticket updated successfully' });
  } catch (error) {
    console.error('Error updating ticket:', error);
    res.status(500).json({ success: false, message: 'Failed to update ticket' });
  }
});

// Get messages for a specific ticket
app.get('/api/tickets/:ticketId/messages', authenticateToken, async (req, res) => {
  try {
    const ticketId = req.params.ticketId;
    
    // Check if user has access to this ticket
    const [ticketCheck] = await pool.promise().execute(
      'SELECT id, user_id FROM tickets WHERE id = ?',
      [ticketId]
    );
    
    if (ticketCheck.length === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
    
    // Clients can only access their own tickets, staff and owner can access any
    if (req.user.role === 'client' && ticketCheck[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    
    // Fetch messages with proper sender_type handling
    const [messages] = await pool.promise().execute(`
      SELECT m.id, m.ticket_id, m.sender_id, m.content, m.file_url, m.created_at,
      u.role as sender_role,
      u.username as sender_username,
      CASE
        WHEN u.role = 'staff' OR u.role = 'owner' THEN 'Admin'
        WHEN u.username IS NOT NULL THEN u.username
        ELSE 'User'
      END as sender,
      CASE
        WHEN u.role = 'staff' OR u.role = 'owner' THEN 'admin'
        ELSE 'user'
      END as sender_type
      FROM messages m
      LEFT JOIN users u ON m.sender_id = u.id
      WHERE m.ticket_id = ?
      ORDER BY m.created_at ASC
    `, [ticketId]);

    console.log(`[Admin Messages] Fetched ${messages.length} messages for ticket ${ticketId}`);
    if (messages.length > 0) {
      console.log('[Admin Messages] First message:', {
        id: messages[0].id,
        sender_id: messages[0].sender_id,
        sender_role: messages[0].sender_role,
        sender_username: messages[0].sender_username,
        sender_type: messages[0].sender_type
      });
    }

    res.status(200).json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch messages' });
  }
});

// Send a message for a specific ticket (with optional file upload)
app.post('/api/tickets/:ticketId/messages', authenticateToken, (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ 
          success: false, 
          message: 'File too large. Maximum size is 50MB.' 
        });
      }
      return res.status(400).json({ 
        success: false, 
        message: err.message 
      });
    } else if (err) {
      return res.status(400).json({ 
        success: false, 
        message: err.message 
      });
    }
    // If no error, proceed to the next middleware
    next();
  });
}, async (req, res) => {
  try {
    const ticketId = req.params.ticketId;
    let { content } = req.body;

    // Security: Sanitize content to prevent XSS
    if (content) {
      content = validator.escape(content);
      // Limit content length
      if (content.length > 5000) {
        return res.status(400).json({ success: false, message: 'Message content is too long (max 5000 characters)' });
      }
    }

    // Check if user has access to this ticket
    const [ticketCheck] = await pool.promise().execute(
      'SELECT id, user_id FROM tickets WHERE id = ?',
      [ticketId]
    );
    
    if (ticketCheck.length === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
    
    // Clients can only access their own tickets, staff and owner can access any
    if (req.user.role === 'client' && ticketCheck[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    
    let fileUrl = null;
    if (req.file) {
      fileUrl = `/uploads/${req.file.filename}`;
    }
    
    // Content can be empty if sending a file
    if (!content && !fileUrl) {
      return res.status(400).json({ success: false, message: 'Message content or file is required' });
    }
    
    try {
      const [result] = await pool.promise().execute(
        'INSERT INTO messages (ticket_id, sender_id, content, file_url) VALUES (?, ?, ?, ?)',
        [ticketId, req.user.id, content || '', fileUrl]
      );
    } catch (insertError) {
      if (insertError.code === 'ER_BAD_FIELD_ERROR' && insertError.sqlMessage.includes('file_url')) {
        // If file_url column doesn't exist, insert without it
        await pool.promise().execute(
          'INSERT INTO messages (ticket_id, sender_id, content) VALUES (?, ?, ?)',
          [ticketId, req.user.id, content || '']
        );
      } else {
        console.error('Database error when inserting message:', insertError);
        return res.status(500).json({ success: false, message: 'Failed to save message' });
      }
    }
    
    res.status(200).json({ success: true, message: 'Message sent successfully' });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ success: false, message: 'Failed to send message' });
  }
});

// Delete a specific message (admin only)
app.delete('/api/admin/messages/:messageId', authenticateToken, authorizeRole(['staff', 'owner']), async (req, res) => {
  try {
    const { messageId } = req.params;

    // Check if message exists
    const [messages] = await pool.promise().execute(
      'SELECT id, file_url FROM messages WHERE id = ?',
      [messageId]
    );

    if (messages.length === 0) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    const message = messages[0];

    // Delete file if it exists
    if (message.file_url) {
      const filePath = path.join(__dirname, message.file_url);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // Delete message from database
    await pool.promise().execute('DELETE FROM messages WHERE id = ?', [messageId]);

    res.status(200).json({ success: true, message: 'Message deleted successfully' });
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({ success: false, message: 'Failed to delete message' });
  }
});

// Delete a specific ticket (admin only)
app.delete('/api/admin/tickets/:ticketId', authenticateToken, authorizeRole(['staff', 'owner']), async (req, res) => {
  try {
    const { ticketId } = req.params;

    // Check if ticket exists
    const [tickets] = await pool.promise().execute(
      'SELECT id FROM tickets WHERE id = ?',
      [ticketId]
    );

    if (tickets.length === 0) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    // Get all messages with files for this ticket
    const [messages] = await pool.promise().execute(
      'SELECT file_url FROM messages WHERE ticket_id = ? AND file_url IS NOT NULL',
      [ticketId]
    );

    // Delete all associated files
    for (const message of messages) {
      const filePath = path.join(__dirname, message.file_url);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // Delete messages first (due to foreign key constraint)
    await pool.promise().execute('DELETE FROM messages WHERE ticket_id = ?', [ticketId]);

    // Delete ticket
    await pool.promise().execute('DELETE FROM tickets WHERE id = ?', [ticketId]);

    res.status(200).json({ success: true, message: 'Ticket and associated messages deleted successfully' });
  } catch (error) {
    console.error('Error deleting ticket:', error);
    res.status(500).json({ success: false, message: 'Failed to delete ticket' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date() });
});

// Serve static files from uploads directory
app.use('/uploads', express.static('uploads'));

// Basic error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Something went wrong!' });
});

// Serve static files from the React build directory
const pathPrefix = '/support';

// For production: serve static files only with /support prefix
if (process.env.NODE_ENV === 'production') {
  app.use(pathPrefix, express.static(path.join(__dirname, 'build')));
  
  // Handle React routing under /support
  app.get(pathPrefix + '/*', (req, res) => {
    res.sendFile(path.join(__dirname, 'build', 'index.html'));
  });
} 
// For development/localhost testing: make it work from both paths
else {
  // Serve static files from both paths to handle assets correctly
  // This handles the case where a React app built for /support tries to load assets from different paths
  app.use(express.static(path.join(__dirname, 'build')));
  app.use(pathPrefix, express.static(path.join(__dirname, 'build')));
  
  // Handle root and other routes for localhost direct access
  // Use regex to exclude API, health, uploads, and support routes from React Router handling
  app.get(/^\/(?!api|health|uploads|support)/, (req, res) => {
    // This regex matches routes that don't start with /api, /health, /uploads, or /support
    res.sendFile(path.join(__dirname, 'build', 'index.html'));
  });
}

// Initialize database with retry mechanism and start server
async function startServer() {
  console.log('Initializing database...');
  
  // Retry mechanism for database connection
  let attempts = 0;
  const maxAttempts = 30; // Try for up to 30 seconds
  const retryDelay = 1000; // 1 second between attempts

  while (attempts < maxAttempts) {
    try {
      await initializeDatabase();
      console.log('Database initialized successfully!');
      
      app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
      });
      return; // Exit if successful
    } catch (error) {
      attempts++;
      console.error(`Database connection attempt ${attempts} failed:`, error.message);
      
      if (attempts >= maxAttempts) {
        console.error('Failed to connect to database after maximum attempts');
        process.exit(1);
      }
      
      // Wait before next attempt
      await new Promise(resolve => setTimeout(resolve, retryDelay));
    }
  }
}

startServer();