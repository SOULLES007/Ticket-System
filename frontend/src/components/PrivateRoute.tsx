/**
 * PrivateRoute Component
 *
 * Purpose: Protected route wrapper that checks JWT authentication and user role
 * Features:
 * - Validates JWT token from localStorage
 * - Checks if user has staff/owner role
 * - Redirects to admin login if unauthorized
 * - Prevents direct URL access to admin routes
 *
 * Usage: Wrap admin routes with this component
 */

import React from 'react';
import { Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

interface DecodedToken {
  id: number;
  username: string;
  role: string;
  exp: number;
}

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const token = localStorage.getItem('token');

  // Check if token exists
  if (!token) {
    console.log('[PrivateRoute] No token found, redirecting to login');
    return <Navigate to="/admin/login" replace />;
  }

  try {
    // Decode and validate token
    const decoded: DecodedToken = jwtDecode(token);

    // Check if token is expired
    const currentTime = Date.now() / 1000;
    if (decoded.exp < currentTime) {
      console.log('[PrivateRoute] Token expired, redirecting to login');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      return <Navigate to="/admin/login" replace />;
    }

    // Check if user has admin privileges (staff or owner role)
    if (decoded.role !== 'staff' && decoded.role !== 'owner') {
      console.log('[PrivateRoute] Insufficient permissions, user role:', decoded.role);
      return <Navigate to="/" replace />;
    }

    // Token valid and user has proper role
    return <>{children}</>;

  } catch (error) {
    console.error('[PrivateRoute] Token validation error:', error);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return <Navigate to="/admin/login" replace />;
  }
};

export default PrivateRoute;
