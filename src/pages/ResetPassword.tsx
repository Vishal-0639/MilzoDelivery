import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../context/AuthContext';
import { Loader } from '../components/Loader';
import { PasswordInput } from '../components/PasswordInput';
import { Milk, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';

export const ResetPassword: React.FC = () => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Recovery session validation states
  const [sessionChecked, setSessionChecked] = useState(false);
  const [hasSession, setHasSession] = useState(false);

  const navigate = useNavigate();

  // Validate the recovery session on mount
  useEffect(() => {
    const verifyRecoverySession = async () => {
      // Mock mode fallback
      const isMock = (import.meta as any).env.VITE_MOCK_FALLBACK === 'true' || !supabase;
      if (isMock) {
        setHasSession(true);
        setSessionChecked(true);
        return;
      }

      // Check if session exists (Supabase SDK auto-parses the email hash token)
      const { data: { session } } = await supabase!.auth.getSession();
      if (session) {
        setHasSession(true);
        setSessionChecked(true);
      } else {
        // Listen to auth changes in case hash parsing takes a brief moment
        const { data: { subscription } } = supabase!.auth.onAuthStateChange(async (_event, currentSession) => {
          if (currentSession) {
            setHasSession(true);
            setSessionChecked(true);
          } else {
            // Check session one more time after a short delay
            setTimeout(async () => {
              const { data: { session: retrySession } } = await supabase!.auth.getSession();
              setHasSession(!!retrySession);
              setSessionChecked(true);
            }, 800);
          }
        });

        return () => {
          subscription.unsubscribe();
        };
      }
    };

    verifyRecoverySession();
  }, []);

  const validatePasswordStrength = (pwd: string) => {
    if (pwd.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Z]/.test(pwd)) {
      return 'Password must contain at least one uppercase letter.';
    }
    if (!/[a-z]/.test(pwd)) {
      return 'Password must contain at least one lowercase letter.';
    }
    if (!/[0-9]/.test(pwd)) {
      return 'Password must contain at least one number.';
    }
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) {
      return 'Password must contain at least one special character.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || !confirmPassword) {
      setError('Please fill in both password fields.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      setError(strengthError);
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    const isMock = (import.meta as any).env.VITE_MOCK_FALLBACK === 'true' || !supabase;

    if (isMock) {
      // Simulate password reset success in mock mode
      setTimeout(() => {
        setLoading(false);
        setSuccess('Password updated successfully! Redirecting to login...');
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      }, 1000);
      return;
    }

    try {
      // Update password for user
      const { error: updateError } = await supabase!.auth.updateUser({
        password: newPassword
      });

      if (updateError) {
        setError(updateError.message);
        setLoading(false);
      } else {
        setSuccess('Password updated successfully! Redirecting to login...');
        
        // Log out to clear the temporary recovery session
        await supabase!.auth.signOut();
        
        setTimeout(() => {
          navigate('/login', { state: { message: 'Password reset successful. Please sign in with your new password.' } });
        }, 2000);
      }
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during password reset.');
      setLoading(false);
    }
  };

  if (!sessionChecked) {
    return <Loader fullScreen message="Validating recovery session..." />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 transition-colors duration-200">
      {loading && <Loader fullScreen message="Updating password..." />}

      <div className="w-full max-w-md">
        {/* Brand Banner */}
        <div className="text-center mb-8">
          <div className="inline-flex p-3 rounded-2xl bg-brand-500 text-white shadow-xl shadow-brand-500/25 mb-4 animate-bounce">
            <Milk size={32} />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-800 dark:text-white font-sans">
            MILZO
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-semibold uppercase tracking-wider">
            Reset Password
          </p>
        </div>

        {/* Card Container */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-850 shadow-2xl glass-shadow">
          
          {!hasSession ? (
            /* Expired / Invalid Session Error Panel */
            <div className="text-center">
              <div className="inline-flex p-3 rounded-full bg-rose-50 text-rose-500 dark:bg-rose-950/20 dark:text-rose-400 mb-4">
                <AlertCircle size={28} />
              </div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">
                Link Invalid or Expired
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                This password reset link is invalid, expired, or has already been used. Please request a new recovery link.
              </p>
              <Link 
                to="/forgot-password"
                className="inline-block w-full py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm rounded-2xl shadow-lg shadow-brand-500/20 hover:shadow-brand-500/35 transition-all duration-200 text-center"
              >
                Request New Link
              </Link>
            </div>
          ) : (
            /* Reset Password Form */
            <>
              <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-3">
                Create New Password
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 font-semibold">
                Please enter a secure password. It must contain at least 8 characters with letters, numbers, and special symbols.
              </p>

              {/* Success Banner */}
              {success && (
                <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl text-xs font-semibold flex items-start space-x-2 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
              )}

              {/* Error Banner */}
              {error && (
                <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-2xl text-xs font-semibold flex items-start space-x-2 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* New Password */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    New Password
                  </label>
                  <PasswordInput
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/50 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-slate-800 transition-all text-slate-800 dark:text-white py-3 rounded-2xl"
                    required
                    leadingIcon={<Lock size={18} />}
                  />
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Confirm Password
                  </label>
                  <PasswordInput
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/50 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-slate-800 transition-all text-slate-800 dark:text-white py-3 rounded-2xl"
                    required
                    leadingIcon={<Lock size={18} />}
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm rounded-2xl shadow-lg shadow-brand-500/20 hover:shadow-brand-500/35 transition-all duration-200 hover-scale mt-2 disabled:opacity-50"
                >
                  Save New Password
                </button>
              </form>
            </>
          )}

        </div>
      </div>
    </div>
  );
};
