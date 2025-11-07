/**
 * App Component - Main Application Router
 *
 * Purpose: Root component with React Router for navigation
 * Routes:
 * - / : Submit Issue (public)
 * - /my-tickets : User Ticket Chat by UID (public)
 * - /admin/login : Admin Login (public)
 * - /admin : Admin Dashboard (protected)
 *
 * Features:
 * - React Router for proper URL-based navigation
 * - Protected routes for admin panel
 * - Clean navigation bar with active state
 * - Responsive design
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import SubmitIssue from './components/SubmitIssue';
import UIDTicketChat from './components/UIDTicketChat';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import PrivateRoute from './components/PrivateRoute';
import './App.css';

/**
 * Navigation Component
 * Shows navbar with active link highlighting
 */
const Navigation: React.FC = () => {
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  // Only show admin link if on admin routes
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <nav className="navbar">
      <div className="nav-logo">
        <img height="40px" width="160px" src="/logo.png" alt="Logo" />
      </div>
      <div className="nav-links">
        {!isAdminRoute && (
          <>
            <Link to="/" className={`nav-btn ${isActive('/') ? 'active' : ''}`}>
              Submit Issue
            </Link>
            <Link to="/my-tickets" className={`nav-btn ${isActive('/my-tickets') ? 'active' : ''}`}>
              My Tickets
            </Link>
          </>
        )}
        {isAdminRoute && (
          <Link to="/admin" className={`nav-btn ${isActive('/admin') ? 'active' : ''}`}>
            Admin Panel
          </Link>
        )}
      </div>
    </nav>
  );
};

/**
 * Main App Component
 */
function App() {
  return (
    <Router>
      <div className="app">
        <Navigation />
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<SubmitIssue />} />
          <Route path="/my-tickets" element={<UIDTicketChat />} />
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* Protected Admin Route */}
          <Route
            path="/admin"
            element={
              <PrivateRoute>
                <AdminDashboard />
              </PrivateRoute>
            }
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
