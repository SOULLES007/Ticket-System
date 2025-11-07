// Database setup script
const { initializeDatabase } = require('./config/db');

console.log('Initializing database...');
initializeDatabase()
  .then(() => {
    console.log('Database initialized successfully!');
    console.log('Default admin user created: admin / admin123');
    process.exit(0);
  })
  .catch(err => {
    console.error('Error initializing database:', err);
    process.exit(1);
  });