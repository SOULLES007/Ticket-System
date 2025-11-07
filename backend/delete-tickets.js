const mysql = require('mysql2');

// Create connection with Docker MySQL credentials
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'rootpassword',
  database: 'southclub_db'
});

async function deleteAllTickets() {
  try {
    console.log('Connecting to database...');

    await new Promise((resolve, reject) => {
      connection.connect((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    console.log('Deleting all messages...');
    await new Promise((resolve, reject) => {
      connection.query('DELETE FROM messages', (err, results) => {
        if (err) reject(err);
        else {
          console.log(`Deleted ${results.affectedRows} messages`);
          resolve();
        }
      });
    });

    console.log('Deleting all tickets...');
    await new Promise((resolve, reject) => {
      connection.query('DELETE FROM tickets', (err, results) => {
        if (err) reject(err);
        else {
          console.log(`Deleted ${results.affectedRows} tickets`);
          resolve();
        }
      });
    });

    console.log('✓ All tickets and messages have been deleted successfully!');

    connection.end();
    process.exit(0);
  } catch (error) {
    console.error('Error deleting tickets:', error.message);
    connection.end();
    process.exit(1);
  }
}

deleteAllTickets();
