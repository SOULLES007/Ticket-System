const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret_key', async (err, user) => {
    if (err) {
      return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }

    // Get user details from database to ensure they still exist and get their role
    try {
      const [userRows] = await pool.promise().execute(
        'SELECT id, username, email, role FROM users WHERE id = ?',
        [user.id]
      );

      if (userRows.length === 0) {
        return res.status(403).json({ success: false, message: 'User no longer exists' });
      }

      req.user = userRows[0];
      next();
    } catch (error) {
      console.error('Error verifying user:', error);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  });
};

const authorizeRole = (roles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `Access denied. Required role: ${roles.join(', ')}` 
      });
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeRole
};