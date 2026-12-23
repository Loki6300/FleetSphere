import { useState } from 'react';
import {
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../services/authService';
import { Icon } from './Icons';

export function LoginPage({ initialError = '', onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError);
  const [successMessage, setSuccessMessage] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSuccessMessage('');
    setPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await registerUser({ fullName, email, password });
        setMode('login');
        setPassword('');
        setSuccessMessage(
          'Viewer account created successfully. Sign in with your credentials.'
        );
      } else {
        await loginUser({ email, password });
        const profile = await fetchCurrentUser();
        onAuthenticated(profile);
      }
    } catch (err) {
      setError(
        err?.message || 'Authentication failed. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-logo">
            <Icon name="sphere" size={22} />
          </div>
          <div>
            <h1 className="auth-brand-title">FleetSphere</h1>
            <p className="auth-brand-subtitle">Smart Fleet Management System</p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="form-success" role="status">
              {successMessage}
            </div>
          )}

          {mode === 'register' && (
            <label className="form-field">
              <span className="form-label">Full Name *</span>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Alex Mercer"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
              />
            </label>
          )}

          <label className="form-field">
            <span className="form-label">Email Address *</span>
            <input
              type="email"
              className="form-input"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>

          <label className="form-field">
            <span className="form-label">Password *</span>
            <input
              type="password"
              className="form-input"
              placeholder={
                mode === 'register'
                  ? 'Minimum 8 characters'
                  : 'Enter your password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === 'register' ? 'new-password' : 'current-password'
              }
            />
          </label>

          {mode === 'register' && (
            <p className="auth-role-note">
              Public registration creates a standard <strong>Viewer</strong>{' '}
              account.
            </p>
          )}

          <button
            type="submit"
            className="btn-primary auth-submit-btn"
            disabled={submitting}
          >
            {submitting
              ? mode === 'register'
                ? 'Creating Account...'
                : 'Signing In...'
              : mode === 'register'
                ? 'Create Account'
                : 'Sign In to FleetSphere'}
          </button>
        </form>
      </div>
    </div>
  );
}
