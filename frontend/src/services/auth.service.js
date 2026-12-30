import { unlinkPush } from '../utils/push';

// Accepts either VITE_API_BASE_URL (full, incl. /api) or VITE_API_URL (server root),
// and always normalises to a single trailing /api segment.
function resolveApiBase() {
  const explicit = import.meta.env.VITE_API_BASE_URL;
  const root = import.meta.env.VITE_API_URL;

  let base = explicit || (root ? `${root}/api` : 'http://localhost:5000/api');
  base = base.replace(/\/+$/, '');

  if (!base.endsWith('/api')) {
    base = `${base}/api`;
  }

  return base;
}

const API_BASE_URL = resolveApiBase();

// Fired whenever the stored session changes, so AuthContext can re-read it
export const AUTH_CHANGE_EVENT = 'foodloop:auth-change';

function notifyAuthChange() {
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

const OFFLINE_MESSAGE = 'Can’t reach the FoodLoop server right now. Check your connection and try again.';

/** fetch that turns a network failure ("Failed to fetch") into a readable message. */
async function request(url, options) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(OFFLINE_MESSAGE);
  }
}

class AuthService {
  /**
   * Store token and user details in localStorage
   */
  setAuth(data) {
    if (data.token) {
      localStorage.setItem('foodloop_token', data.token);
    }
    if (data.user) {
      localStorage.setItem('foodloop_user', JSON.stringify(data.user));
    }
    notifyAuthChange();
  }

  /**
   * Get stored JWT token
   */
  getToken() {
    return localStorage.getItem('foodloop_token');
  }

  /**
   * Get stored user profile
   */
  getUser() {
    const userStr = localStorage.getItem('foodloop_user');
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  }

  /**
   * Clear session
   */
  clearAuth() {
    localStorage.removeItem('foodloop_token');
    localStorage.removeItem('foodloop_user');
    // Legacy keys written by older builds; a stale one would outlive logout
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    notifyAuthChange();
  }

  /**
   * Login user
   */
  async login(email, password) {
    const response = await request(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Login failed. Please verify your credentials.');
    }

    if (data.data) {
      this.setAuth(data.data);
    }

    return data;
  }

  /**
   * Register user with role-specific multipart form data and Cloudflare R2 file attachments
   */
  async register(formData) {
    const response = await request(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      body: formData // multipart/form-data (browser sets boundary automatically)
    });

    const data = await response.json();

    if (!response.ok) {
      const errorMsg = data.errors && data.errors.length > 0 
        ? data.errors.join(', ') 
        : data.message || 'Registration failed.';
      throw new Error(errorMsg);
    }

    if (data.data) {
      this.setAuth(data.data);
    }

    return data;
  }

  /**
   * Fetch logged-in user profile
   */
  async getProfile() {
    const token = this.getToken();
    if (!token) throw new Error('No authentication token found');

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Failed to fetch user profile');
    }

    return data.data?.user;
  }

  /**
   * Save a donor's or receiver's own name, phone and address on the server,
   * then store the updated account so every screen shows the new details.
   */
  async updateProfile({ name, contactNo, address }) {
    const token = this.getToken();
    if (!token) throw new Error('You’re signed out. Log in again to save your profile.');

    const response = await request(`${API_BASE_URL}/auth/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ name, contactNo, address })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || 'We couldn’t save your changes. Try again.');
    }

    const user = data.data?.user;
    if (user) this.setAuth({ user });
    return user;
  }

  /**
   * Re-read the signed-in account from the server and store it, so changes
   * made on another device show here. Fails quietly: the stored copy stays.
   */
  async refreshProfile() {
    try {
      const user = await this.getProfile();
      if (user && JSON.stringify(user) !== localStorage.getItem('foodloop_user')) {
        this.setAuth({ user });
      }
    } catch {
      // Offline or signed out: keep showing what we have
    }
  }

  /**
   * Check email availability in real-time
   */
  async checkEmail(email) {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      return data.data?.isAvailable ?? true;
    } catch {
      return true;
    }
  }

  /**
   * Landing route for a role once authenticated
   */
  getDashboardPath(role) {
    switch ((role || '').toUpperCase()) {
      case 'DRIVER':
        return '/driver';
      case 'DONOR':
        return '/donor';
      case 'RECEIVER':
        return '/receiver';
      case 'ADMIN':
        return '/admin';
      default:
        return '/';
    }
  }

  /**
   * Role of the currently stored user, if any
   */
  getRole() {
    return this.getUser()?.role || null;
  }

  isAuthenticated() {
    return Boolean(this.getToken());
  }

  /**
   * Logout user
   */
  async logout() {
    const token = this.getToken();
    if (token) {
      // While still signed in: this device stops getting this account's alerts
      await unlinkPush();
      try {
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      } catch (err) {
        console.warn('Logout network error:', err);
      }
    }
    this.clearAuth();
  }
}

export default new AuthService();
