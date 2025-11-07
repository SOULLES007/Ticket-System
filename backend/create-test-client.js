const { pool } = require('./config/db');
const bcrypt = require('bcryptjs');

async function createTestClient() {
  try {
    console.log('Creating test client account...');
    
    // Hash the password
    const hashedPassword = await bcrypt.hash('client123', 10);
    
    // Insert test client user
    const [result] = await pool.promise().execute(
      'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
      ['testclient', 'testclient@southclub.buzz', hashedPassword, 'client']
    );
    
    console.log('Test client account created successfully!');
    console.log('Username: testclient');
    console.log('Password: client123');
    console.log('Role: client');
    
    // Close the connection pool
    await pool.end();
  } catch (error) {
    console.error('Error creating test client:', error);
  }
}

createTestClient();