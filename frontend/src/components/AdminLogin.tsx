/**
 * AdminLogin Component
 *
 * Purpose: Dedicated login page for admin/staff access
 * Features:
 * - Username/password authentication
 * - JWT token generation and storage
 * - Role validation (staff/owner only)
 * - Error handling with user feedback
 * - Auto-redirect to dashboard on success
 * - High-contrast UI for accessibility
 *
 * Security: Only users with staff/owner role can access admin dashboard
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import './AdminLogin.css';

interface DecodedToken {
  id: number;
  username: string;
  role: string;
  exp: number;
}

const AdminLogin: React.FC = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Check if already logged in
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decoded: DecodedToken = jwtDecode(token);
        const currentTime = Date.now() / 1000;

        // If token valid and user is staff/owner, redirect to dashboard
        if (decoded.exp > currentTime && (decoded.role === 'staff' || decoded.role === 'owner')) {
          console.log('[AdminLogin] Already authenticated, redirecting to dashboard');
          navigate('/admin');
        }
      } catch (err) {
        // Invalid token, clear storage
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validation
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password');
      setLoading(false);
      return;
    }

    try {
      console.log('[AdminLogin] Attempting login for user:', username);

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok && data.token) {
        // Decode token to verify role
        const decoded: DecodedToken = jwtDecode(data.token);

        // Check if user has admin privileges
        if (decoded.role !== 'staff' && decoded.role !== 'owner') {
          setError('Access denied. This area is for staff/admin only.');
          setLoading(false);
          return;
        }

        // Store token and user info
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        console.log('[AdminLogin] Login successful, role:', decoded.role);

        // Redirect to admin dashboard
        navigate('/admin');
      } else {
        setError(data.error || 'Invalid credentials. Please try again.');
      }
    } catch (err) {
      console.error('[AdminLogin] Login error:', err);
      setError('Connection error. Please check your network and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-container">
      <div className="admin-login-box">
        <div className="admin-login-header">
          <h1>🎫 Admin Login</h1>
          <p>Staff & Owner Access Only</p>
        </div>

        <form onSubmit={handleLogin} className="admin-login-form">
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              disabled={loading}
              autoComplete="username"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={loading}
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="error-message">
              <span>⚠️</span> {error}
            </div>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <div className="admin-login-footer">
          <p>Default admin credentials:</p>
          <p className="credentials">Username: <strong>admin</strong> | Password: <strong>admin123</strong></p>
          <button
            className="back-button"
            onClick={() => navigate('/')}
          >
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
