# 🎫 SouthClub Support Ticket System

A modern, scalable support ticket management system built with React, TypeScript, Node.js, Express, and MySQL. Features a **Telegram-inspired admin dashboard** optimized for handling **1000+ daily users** with high-performance architecture and beautiful Gruvbox dark theme.

## Project Structure

```
southclub.buzz/
├── frontend/                 # React application
│   ├── public/              # Static assets
│   │   ├── index.html       # Main HTML file
│   │   ├── logo.png         # Logo image
│   │   └── manifest.json    # App manifest
│   ├── src/                 # Source code
│   │   ├── App.tsx          # Main React component
│   │   ├── App.css          # Component styles
│   │   ├── components/      # React components
│   │   │   ├── Login.tsx    # Login/Registration component
│   │   │   ├── TicketPanel.tsx # Admin ticket panel
│   │   │   └── UserTicketMessages.tsx # User ticket messages
│   │   └── index.tsx        # App entry point
│   └── package.json         # Frontend dependencies
├── backend/                 # Express.js server
│   ├── config/              # Configuration files
│   │   └── db.js            # Database configuration
│   ├── middleware/          # Middleware functions
│   │   └── auth.js          # Authentication middleware
│   ├── server.js            # Main server file
│   ├── setup.js             # Database setup script
│   ├── create-test-client.js # Test client creation script
│   └── package.json         # Backend dependencies
├── Dockerfile              # Multi-stage Docker build
├── docker-compose.yml      # Docker Compose configuration
└── README.md               # This file
```

## Features

- Complete authentication system with JWT tokens
- Role-based access control (client, staff, owner)
- React frontend with TypeScript
- Express.js backend with MySQL database
- Support for multiple issue types:
  - Deposit Not Received
  - Withdrawal Problem
  - Modify Bank Account
  - Change Bank Account
  - Wingo 1 Min Win Streak Bonus
- File upload capability
- Real-time messaging between users and staff
- Admin ticket management panel

## Setup and Running

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- MySQL database
- Docker (optional, for containerized deployment)

### Database Setup

1. Ensure you have a MySQL server running
2. Update the `.env` file in the backend directory with your database credentials:
   ```
   DB_HOST=localhost
   DB_USER=your_mysql_username
   DB_PASSWORD=your_mysql_password
   DB_NAME=southclub_db
   JWT_SECRET=your_super_secret_jwt_key_for_southclub_app
   PORT=5000
   NODE_ENV=development
   ```

### Development

1. Install frontend dependencies:
   ```bash
   cd frontend
   npm install
   ```

2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```

3. Initialize the database and create default admin account:
   ```bash
   cd backend
   npm run setup
   ```

4. Create test client account:
   ```bash
   cd backend
   npm run create-test-client
   ```

5. Run the backend:
   ```bash
   cd backend
   npm start
   ```

6. In a separate terminal, run the frontend:
   ```bash
   cd frontend
   npm start
   ```

### Production (Docker)

1. Update the environment variables in docker-compose.yml as needed
2. Build and run the Docker container:
   ```bash
   docker-compose up -d
   ```

The application will be available at `http://localhost:5000`.

### Test Accounts

After running the setup scripts, you'll have these test accounts:

**Owner Account (created automatically):**
- Username: `admin`
- Password: `admin123`
- Role: `owner`

**Client Account (created manually):**
- Username: `testclient`
- Password: `client123`
- Role: `client`

### Environment Variables

- `REACT_APP_BACKEND_URL`: Optional, specify the backend URL when running frontend separately (e.g., `http://localhost:5000`)

## API Endpoints

- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user and get JWT token
- `POST /api/submit_issue` - Submit a new ticket (requires authentication)
- `GET /api/fetch_issues` - Fetch tickets for an account (requires authentication)
- `GET /api/admin/tickets` - Get all tickets (requires staff/owner role)
- `PUT /api/admin/tickets/:id` - Update ticket status (requires staff/owner role)
- `GET /api/tickets/:ticketId/messages` - Get messages for a ticket (requires authentication)
- `POST /api/tickets/:ticketId/messages` - Send a message for a ticket (requires authentication)
- `GET /health` - Health check endpoint
- `GET /uploads/:filename` - Serve uploaded files

## File Uploads

Uploaded files are stored in the `uploads/` directory in the backend. This directory is created automatically if it doesn't exist.

## Role-Based Access

- **Client**: Can submit tickets, view their own tickets, and communicate via messages
- **Staff**: Can view and manage all tickets, update statuses, and communicate with users
- **Owner**: Has same capabilities as staff plus administrative features