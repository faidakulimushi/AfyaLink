import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

const initialState = {
  user: null,
  token: localStorage.getItem('afyalink_token') || null,
  isAuthenticated: false,
  isLoading: true,
};

const getAuthErrorMessage = (error, fallback) => {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ERR_API_CONFIG' || error.code === 'ERR_AUTH_RESPONSE') {
    return error.message;
  }
  if (error.response?.status === 404) {
    return 'Authentication endpoint not found. Check the deployed API route.';
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Cannot reach AfyaLink API. Check the Vercel deployment and API/database configuration.';
  }
  return fallback;
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'AUTH_LOADING':
      return { ...state, isLoading: true };
    case 'AUTH_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
      };
    case 'AUTH_FAILURE':
      return { ...state, user: null, token: null, isAuthenticated: false, isLoading: false };
    case 'LOGOUT':
      return { ...state, user: null, token: null, isAuthenticated: false, isLoading: false };
    case 'UPDATE_USER':
      return { ...state, user: action.payload };
    default:
      return state;
  }
};

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Load user from token on mount
  useEffect(() => {
    const loadUser = async () => {
      const token = localStorage.getItem('afyalink_token');
      if (!token) {
        dispatch({ type: 'AUTH_FAILURE' });
        return;
      }
      try {
        const { user } = await authService.getMe();
        dispatch({ type: 'AUTH_SUCCESS', payload: { user, token } });
      } catch {
        localStorage.removeItem('afyalink_token');
        dispatch({ type: 'AUTH_FAILURE' });
      }
    };
    loadUser();
  }, []);

  const login = useCallback(async (credentials) => {
    dispatch({ type: 'AUTH_LOADING' });
    try {
      const { token, user } = await authService.login({
        ...credentials,
        email: credentials.email?.trim().toLowerCase(),
      });
      localStorage.setItem('afyalink_token', token);
      dispatch({ type: 'AUTH_SUCCESS', payload: { user, token } });
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}!`);
      return { success: true, user };
    } catch (err) {
      localStorage.removeItem('afyalink_token');
      dispatch({ type: 'AUTH_FAILURE' });
      const message = getAuthErrorMessage(err, 'Unable to sign in. Please try again.');
      toast.error(message);
      return { success: false, message };
    }
  }, []);

  const register = useCallback(async (data) => {
    try {
      const { token, user } = await authService.register(data);
      localStorage.setItem('afyalink_token', token);
      dispatch({ type: 'AUTH_SUCCESS', payload: { user, token } });
      toast.success('Registration successful!');
      return { success: true, user };
    } catch (err) {
      const message = getAuthErrorMessage(err, 'Registration failed.');
      toast.error(message);
      return { success: false, message };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore logout API errors
    }
    localStorage.removeItem('afyalink_token');
    dispatch({ type: 'LOGOUT' });
    toast.success('Logged out successfully.');
    window.location.href = '/login';
  }, []);

  const updateUser = useCallback((user) => {
    dispatch({ type: 'UPDATE_USER', payload: user });
  }, []);

  const hasRole = useCallback(
    (...roles) => state.user && roles.includes(state.user.role),
    [state.user]
  );

  return (
    <AuthContext.Provider
      value={{ ...state, login, register, logout, updateUser, hasRole }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export default AuthContext;
