const mysql = require('mysql2');
require('dotenv').config();

// Create a connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'southclub_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Create tables if they don't exist
const initializeDatabase = async () => {
  const connection = await pool.promise().getConnection();
  
  try {
    // Create users table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('client', 'staff', 'owner') DEFAULT 'client',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Create tickets table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS tickets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ticket_uid VARCHAR(255) UNIQUE,
        user_id INT NULL,
        issue VARCHAR(255) NOT NULL,
        account VARCHAR(255) NOT NULL,
        status ENUM('Pending', 'In Progress', 'Resolved', 'Closed') DEFAULT 'Pending',
        assigned_to INT NULL,
        priority ENUM('Low', 'Medium', 'High') DEFAULT 'Medium',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Create messages table if it doesn't exist
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ticket_id INT,
        sender_id INT NULL,
        content TEXT NOT NULL,
        file_url VARCHAR(500) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        read_status BOOLEAN DEFAULT FALSE,
        FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);
    
    // Add file_url column if it doesn't exist
    try {
      // First check if column exists
      const [columns] = await connection.execute(`
        SELECT COLUMN_NAME 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'messages' 
        AND COLUMN_NAME = 'file_url'
      `);
      
      if (columns.length === 0) {
        // Column doesn't exist, so add it
        await connection.execute(`
          ALTER TABLE messages 
          ADD COLUMN file_url VARCHAR(500) NULL
        `);
        console.log('Added file_url column to messages table');
      }
    } catch (error) {
      console.log('Error checking/adding file_url column:', error.message);
    }

    // Insert default admin user if none exists
    const [rows] = await connection.execute('SELECT * FROM users WHERE role = "owner" LIMIT 1');
    if (rows.length === 0) {
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await connection.execute(
        'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
        ['admin', 'admin@southclub.buzz', hashedPassword, 'owner']
      );
      console.log('Default admin user created: admin / admin123');
    }
    
    // Add ticket_uid column if it doesn't exist (for backwards compatibility)
    try {
      const [columns] = await connection.execute(`
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'tickets'
        AND COLUMN_NAME = 'ticket_uid'
      `);

      if (columns.length === 0) {
        // Column doesn't exist, so add it
        await connection.execute(`
          ALTER TABLE tickets
          ADD COLUMN ticket_uid VARCHAR(255) UNIQUE
        `);
        console.log('Added ticket_uid column to tickets table');
      }
    } catch (error) {
      console.log('Error checking/adding ticket_uid column:', error.message);
    }

    // Make user_id nullable in tickets table (for unauthenticated submissions)
    try {
      await connection.execute(`
        ALTER TABLE tickets
        MODIFY COLUMN user_id INT NULL
      `);
      console.log('Updated user_id column to allow NULL values');
    } catch (error) {
      console.log('Error updating user_id column:', error.message);
    }

    // Make sender_id nullable in messages table (for unauthenticated messages)
    try {
      await connection.execute(`
        ALTER TABLE messages
        MODIFY COLUMN sender_id INT NULL
      `);
      console.log('Updated sender_id column to allow NULL values');
    } catch (error) {
      console.log('Error updating sender_id column:', error.message);
    }

    connection.release();
  } catch (error) {
    console.error('Error initializing database:', error);
    connection.release();
    throw error;
  }
};

// Function to generate a unique ticket UID
function generateTicketUID() {
  // Generate a random string with timestamp to ensure uniqueness
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substr(2, 5);
  return `TKT-${timestamp}-${randomPart}`.toUpperCase();
}

module.exports = {
  pool,
  initializeDatabase,
  generateTicketUID
};