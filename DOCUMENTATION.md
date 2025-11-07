# 🎫 SouthClub Support Ticket System - Complete Documentation

## 📋 Table of Contents

1. [Overview](#overview)
2. [New Features (v2.0)](#new-features-v20)
3. [Architecture](#architecture)
4. [Installation & Setup](#installation--setup)
5. [User Guide](#user-guide)
6. [Admin Guide](#admin-guide)
7. [API Reference](#api-reference)
8. [Performance & Scalability](#performance--scalability)
9. [Security](#security)
10. [Customization](#customization)
11. [Troubleshooting](#troubleshooting)

---

## 🌟 Overview

SouthClub is a production-ready support ticket management system designed to handle high traffic (1000+ daily users) with a modern, intuitive interface. The system features:

- **Public Ticket Submission**: Users can submit tickets without registration
- **Real-time Chat**: Bi-directional messaging between users and support staff
- **Telegram-style Admin Panel**: Modern, efficient dashboard for managing tickets
- **High Performance**: Optimized with pagination, efficient polling, and GPU-accelerated UI
- **Role-Based Access**: Secure authentication with granular permissions
- **File Upload Support**: Images and videos up to 50MB

---

## ✨ New Features (v2.0)

### Major Improvements

#### 1. **Telegram-Inspired Admin Dashboard**
- **Two-Column Layout**: Left sidebar for ticket list, right panel for conversation
- **High-Contrast Design**: Gruvbox theme with WCAG AA compliant colors for maximum visibility
- **Real-time Updates**: Auto-polling every 15s for tickets, 5s for active messages
- **Smart Pagination**: 50 tickets per page for optimal performance
- **Advanced Filtering**: Search by UID, issue type, account, or status

#### 2. **Separate Admin Authentication**
- **Dedicated Login Page** (`/admin/login`)
- **Protected Routes**: PrivateRoute component validates JWT + role
- **Auto-redirect**: Unauthorized users redirected to login
- **Session Persistence**: JWT tokens stored in localStorage

#### 3. **React Router Integration**
- **URL-based Navigation**: Proper routes instead of state-based views
- **Deep Linking**: Direct access to specific pages via URLs
- **Browser History**: Back/forward buttons work correctly
- **Active Nav States**: Visual feedback for current page

#### 4. **Enhanced Performance**
- **Client-side Pagination**: Reduces DOM elements and rendering time
- **Efficient Polling**: Different intervals for ticket list (15s) vs messages (5s)
- **GPU Acceleration**: CSS transforms for smooth animations
- **Lazy Loading**: Components load on demand
- **Request Debouncing**: Prevents excessive API calls

#### 5. **Improved User Experience**
- **Prominent Ticket UID**: Large, copyable ticket ID on submission success
- **File Preview**: Images/videos displayed inline in chat
- **Auto-scroll**: Messages thread scrolls to latest automatically
- **Loading States**: Clear feedback during API calls
- **Error Handling**: User-friendly error messages

---

## 🏗️ Architecture

### Frontend Structure

```
frontend/src/
├── App.tsx                          # Main router with React Router
├── App.css                          # Global Gruvbox theme styles
├── components/
│   ├── SubmitIssue.tsx             # Public ticket submission page
│   ├── UIDTicketChat.tsx           # Public ticket chat (by UID)
│   ├── UIDTicketChat.css           # Ticket chat styles
│   ├── AdminLogin.tsx              # Admin authentication page
│   ├── AdminLogin.css              # Login page styles
│   ├── AdminDashboard.tsx          # Telegram-style admin panel
│   ├── AdminDashboard.css          # Dashboard styles (Telegram-inspired)
│   ├── PrivateRoute.tsx            # Auth guard for protected routes
│   ├── TicketPanel.tsx             # [DEPRECATED] Old admin panel
│   └── UserTicketMessages.tsx      # [DEPRECATED] Old user messages
├── index.tsx                        # React entry point
└── index.css                        # CSS reset
```

### Backend Structure

```
backend/
├── server.js                        # Express server with all API endpoints
├── config/
│   └── db.js                        # MySQL connection & schema setup
├── middleware/
│   └── auth.js                      # JWT authentication & RBAC
├── uploads/                         # File upload storage
└── .env                             # Environment configuration
```

### Routes

| Path | Component | Access | Description |
|------|-----------|--------|-------------|
| `/` | SubmitIssue | Public | Ticket submission form |
| `/my-tickets` | UIDTicketChat | Public | Track ticket by UID |
| `/admin/login` | AdminLogin | Public | Admin authentication |
| `/admin` | AdminDashboard | Protected | Admin ticket management |

---

## 📦 Installation & Setup

### Prerequisites
- **Node.js** 16+ and npm
- **MySQL** 8.0+
- **Git**

### Quick Start

#### 1. Clone Repository
```bash
git clone <repository-url>
cd southclub.buzz
```

#### 2. Backend Setup
```bash
cd backend
npm install

# Create .env file
cat > .env <<EOF
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=southclub_db
JWT_SECRET=$(openssl rand -base64 32)
PORT=5000
NODE_ENV=development
EOF

# Initialize database
npm run setup

# Start backend
npm run dev    # Development with auto-reload
# OR
npm start      # Production
```

#### 3. Frontend Setup
```bash
cd frontend
npm install
npm start
```

Access the app at:
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`

### Docker Deployment

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

---

## 👥 User Guide

### Submitting a Ticket

1. **Navigate to Home** (`/`)
2. **Select Issue Type**:
   - Deposit Not Received
   - Withdrawal Problem
   - Modify Bank Account
   - Change Bank Account
   - Wingo 1 Min Win Streak Bonus
3. **Fill Required Fields**:
   - Account ID (mandatory)
   - Issue-specific details
4. **Upload Supporting Files** (optional)
5. **Submit** and **SAVE YOUR TICKET UID** (e.g., `TCK-ABC123`)

### Tracking Your Ticket

1. **Go to "My Tickets"** (`/my-tickets`)
2. **Enter Ticket UID** (case-sensitive)
3. **View Status**:
   - 🔴 Pending
   - 🟡 In Progress
   - 🟢 Resolved
   - ⚫ Closed
4. **Send Messages** to support staff
5. **Upload Files** if requested

---

## 🔧 Admin Guide

### Logging In

1. Navigate to **Admin Panel** (`/admin`)
2. If not authenticated, redirected to `/admin/login`
3. Enter credentials:
   - **Default Admin**: username `admin`, password `admin123`
4. Upon success, redirected to dashboard

⚠️ **IMPORTANT**: Change default password in production!

### Managing Tickets

#### Dashboard Overview

```
┌─────────────────────────────────────────────────┐
│  🎫 SouthClub Admin      👤 admin  [Logout]    │
├──────────────┬──────────────────────────────────┤
│  🔍 Search   │  Chat Area                       │
│  [Filter ▼]  │  ─────────────────────────       │
│              │  Selected ticket conversation    │
│  TCK-ABC123  │  and message thread displayed    │
│  🔴 Pending  │  here with real-time updates     │
│  2m ago      │                                   │
│              │  Ticket details panel below      │
│  TCK-XYZ456  │  for status/priority/assignment  │
│  🟡 In Prog  │                                   │
│  5m ago      │  [Type message...] [Send]        │
│              │                                   │
│  [1] 2 [→]   │                                   │
└──────────────┴──────────────────────────────────┘
```

#### Key Actions

1. **View All Tickets**:
   - Left sidebar shows all tickets sorted by latest activity
   - Scroll or use pagination (50 per page)

2. **Search & Filter**:
   - **Search Bar**: Filter by UID, issue type, or account
   - **Status Filter**: All / Pending / In Progress / Resolved / Closed

3. **Select Ticket**:
   - Click any ticket in sidebar
   - Ticket details and message thread appear on right

4. **Update Status**:
   - Dropdown in ticket details panel
   - Options: Pending → In Progress → Resolved → Closed

5. **Set Priority**:
   - Dropdown: Low / Medium / High
   - Color-coded badges

6. **Assign to Staff**:
   - Dropdown shows all staff/owner users
   - Assign tickets for workload distribution

7. **Send Messages**:
   - Type in input field
   - Click 📎 to attach files (images/videos, max 50MB)
   - Press Enter or click Send

8. **Auto-refresh**:
   - Ticket list refreshes every 15 seconds
   - Active message thread refreshes every 5 seconds

---

## 🔌 API Reference

### Authentication

#### POST `/api/auth/login`
```json
Request:
{
  "username": "admin",
  "password": "admin123"
}

Response:
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com",
    "role": "owner"
  }
}
```

### Tickets

#### GET `/api/admin/tickets` (Admin Only)
```
Headers:
Authorization: Bearer <token>

Response:
{
  "tickets": [
    {
      "id": 123,
      "ticket_uid": "TCK-ABC123",
      "issue": "Deposit Not Received",
      "account": "12345",
      "status": "Pending",
      "priority": "Medium",
      "created_at": "2025-01-15T10:30:00Z",
      "updated_at": "2025-01-15T11:00:00Z",
      "assigned_to": 2,
      "user_id": 5
    },
    ...
  ]
}
```

#### PUT `/api/admin/tickets/:id` (Admin Only)
```json
Request:
{
  "status": "In Progress",    // Optional
  "priority": "High",          // Optional
  "assigned_to": 2             // Optional
}

Response:
{
  "success": true,
  "message": "Ticket updated successfully"
}
```

### Messages

#### GET `/api/tickets/:ticketId/messages`
```
Headers:
Authorization: Bearer <token>

Response:
{
  "messages": [
    {
      "id": 1,
      "content": "I need help",
      "file_url": null,
      "created_at": "2025-01-15T10:30:00Z",
      "sender_username": "user123",
      "sender_role": "client"
    },
    ...
  ]
}
```

#### POST `/api/tickets/:ticketId/messages`
```
Headers:
Authorization: Bearer <token>
Content-Type: multipart/form-data

Form Data:
- content: "We're looking into it"
- file: (optional attachment)

Response:
{
  "success": true,
  "message": "Message sent successfully"
}
```

### Staff

#### GET `/api/admin/staff` (Admin Only)
```
Headers:
Authorization: Bearer <token>

Response:
{
  "staff": [
    { "id": 1, "username": "admin", "role": "owner" },
    { "id": 2, "username": "support_agent", "role": "staff" }
  ]
}
```

---

## 🚀 Performance & Scalability

### Current Optimizations

#### Frontend
- ✅ **Pagination**: 50 tickets per page (configurable)
- ✅ **Smart Polling**: 15s for tickets, 5s for messages
- ✅ **GPU Acceleration**: CSS transforms use `translateZ(0)`
- ✅ **Lazy Loading**: Route-based code splitting
- ✅ **LocalStorage Caching**: JWT tokens and session data

#### Backend
- ✅ **Connection Pooling**: 10 MySQL connections
- ✅ **Indexed Queries**: All primary/foreign keys indexed
- ✅ **Prepared Statements**: SQL injection prevention
- ✅ **File Size Limits**: 50MB max upload
- ✅ **Error Handling**: Graceful degradation

### Scaling Beyond 1000 Users/Day

#### Horizontal Scaling
```
                ┌──────────────┐
User ────────→  │  Load        │
User ────────→  │  Balancer    │
User ────────→  │  (nginx)     │
                └──────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
   ┌────▼───┐     ┌────▼───┐     ┌───▼────┐
   │ Node 1 │     │ Node 2 │     │ Node 3 │
   └────┬───┘     └────┬───┘     └───┬────┘
        │              │              │
        └──────────────┼──────────────┘
                       │
                ┌──────▼──────┐
                │    MySQL    │
                │   Cluster   │
                └─────────────┘
```

#### Recommended Upgrades
1. **Redis**: Session management and query caching
2. **CDN**: Serve static assets and uploaded files
3. **WebSockets**: Replace polling with Socket.io (10,000+ users)
4. **Database Sharding**: Partition by date or user ID
5. **Elasticsearch**: Full-text search for tickets/messages

---

## 🔒 Security

### Authentication Flow
1. User submits credentials → `/api/auth/login`
2. Backend validates with bcrypt
3. JWT token generated (24h expiration)
4. Token stored in browser localStorage
5. Every protected request includes `Authorization: Bearer <token>`
6. Backend middleware validates token + checks role

### Role-Based Access Control

| Role | Permissions |
|------|-------------|
| **Client** | Submit tickets, view own tickets, send messages |
| **Staff** | View all tickets, update status/priority, assign tickets, send messages |
| **Owner** | All staff permissions + user management |

### Best Practices

✅ **Do**:
- Change default admin password immediately
- Use HTTPS in production
- Set strong JWT_SECRET (32+ random characters)
- Enable rate limiting on login endpoint
- Regularly update dependencies

❌ **Don't**:
- Commit `.env` files to Git
- Share JWT tokens between users
- Store sensitive data in localStorage (only tokens)
- Expose internal error details to users

---

## 🎨 Customization

### Changing Color Theme

Edit `AdminDashboard.css`:

```css
/* Replace Gruvbox colors */
:root {
  --bg-dark: #your-color;
  --fg-main: #your-color;
  --accent-red: #your-color;
  /* etc */
}
```

### Adjusting Pagination

Edit `AdminDashboard.tsx:42`:

```typescript
const [ticketsPerPage] = useState(100); // Change from 50
```

### Modifying Polling Intervals

Edit `AdminDashboard.tsx`:

```typescript
// Line 246: Ticket list polling
setInterval(() => { loadTickets(); }, 30000); // Change from 15000

// Line 260: Message polling
setInterval(() => { loadMessages(selectedTicket.id); }, 10000); // Change from 5000
```

### Adding New Issue Type

1. **Frontend** (`SubmitIssue.tsx:116`):
```tsx
<option value="newIssueType">New Issue Name</option>
```

2. **Add form section** (`SubmitIssue.tsx:450+`):
```tsx
<div id="newIssueTypeForm" className="additional-form">
  {/* Your custom fields */}
</div>
```

3. **Backend**: Handle additional fields in `/api/submit_issue` endpoint

---

## 🐛 Troubleshooting

### Common Issues

#### 1. Admin Dashboard Not Loading Tickets

**Symptoms**: Empty sidebar, "Loading tickets..." forever

**Solution**:
```bash
# Check backend is running
curl http://localhost:5000/health

# Check JWT token
# Open browser DevTools → Application → Local Storage → token

# Verify role in database
mysql -u root -p southclub_db
SELECT id, username, role FROM users WHERE username='admin';
# Role should be 'staff' or 'owner'
```

#### 2. "Token Expired" Error

**Symptoms**: Redirect to login after some time

**Solution**:
- JWT tokens expire after 24 hours
- Re-login to admin panel
- Check server time is synchronized (important for token expiration)

#### 3. File Uploads Failing

**Symptoms**: Error when sending messages with attachments

**Solution**:
```bash
# Check uploads directory exists
mkdir -p backend/uploads
chmod 755 backend/uploads

# Verify file size (max 50MB)
# Check file type (images/videos only)
```

#### 4. Messages Not Updating

**Symptoms**: Messages don't appear in real-time

**Solution**:
- Check browser console for errors
- Verify polling is active (should see API calls every 5s)
- Check backend logs for API errors
- Ensure ticket ID is correct

#### 5. Database Connection Errors

**Symptoms**: "Failed to connect to database"

**Solution**:
```bash
# Test MySQL connection
mysql -u root -p

# Check .env credentials
cat backend/.env

# Verify MySQL is running
sudo systemctl status mysql   # Linux
brew services list | grep mysql  # macOS
```

### Debug Mode

Enable detailed logging:

```bash
# Backend
cd backend
DEBUG=* npm start

# Frontend (browser console)
localStorage.debug = '*'
```

---

## 📞 Support

**Default Admin Credentials**:
- Username: `admin`
- Password: `admin123`

**File Limits**:
- Max size: 50MB
- Allowed types: Images (JPEG, PNG, GIF, WebP, SVG), Videos (MP4, WebM, OGG, MOV)

**Polling Intervals**:
- Ticket list: 15 seconds
- Active messages: 5 seconds

**Pagination**:
- Tickets per page: 50 (configurable)

---

## 📝 Changelog

### Version 2.0.0 (2025-01-15)
- ✨ Telegram-style admin dashboard with two-column layout
- ✨ Separate admin login page with protected routes
- ✨ React Router integration for proper URL-based navigation
- ✨ Pagination system for handling 1000+ daily users
- ✨ High-contrast Gruvbox theme for better visibility
- ✨ Staff assignment and priority management features
- 🎨 Modern, intuitive UI/UX with active states
- 🚀 Performance optimizations: efficient polling, GPU acceleration
- 🔒 Enhanced security with role-based access control
- 📚 Comprehensive documentation

### Version 1.0.0 (Initial)
- Basic ticket submission and tracking
- Simple admin panel
- JWT authentication
- File upload support

---

**Built with ❤️ for SouthClub** | [Report Issues](https://github.com/your-repo/issues)
