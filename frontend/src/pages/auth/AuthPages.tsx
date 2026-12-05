import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck, ArrowRight } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../services/supabaseClient';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/FormControls';
import { Card } from '../../components/common/Card';
import { BrandMark } from '../../components/common/BrandMark';
import { PageTransition } from '../../components/common/MotionPrimitives';

const AuthShell: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <PageTransition className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-10 left-1/4 h-72 w-72 rounded-full glow-orb-blue opacity-60 blur-[110px]"
    />
    <div className="relative w-full neon-frame rounded-2xl shadow-elevated">
      <div className="grid w-full overflow-hidden rounded-[15px] bg-surface lg:grid-cols-12">
        {/* Left Investigative Context Panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-void p-9 border-r border-border lg:col-span-5 lg:flex">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-grid-tech opacity-75" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full glow-orb-violet blur-3xl"
          />

          <div className="relative space-y-6">
            <BrandMark size="md" showTagline />
            <div className="space-y-3 pt-4">
              <h2 className="font-display text-2xl font-bold leading-snug text-ink">
                Private, traceable cyber fraud evidence analysis.
              </h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary">
                Every uploaded file is hashed with SHA-256, stored privately, and isolated by
                row-level ownership controls.
              </p>
            </div>
          </div>

          <div className="relative space-y-3 border-t border-border pt-6 text-[13.5px] text-ink-secondary">
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-teal" />
              <span>Private Supabase storage with authenticated access</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-accent-bright" />
              <span>Deterministic extraction enabled locally by default</span>
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="p-6 sm:p-10 lg:col-span-7">
          <div className="mx-auto max-w-md space-y-6">
            <div>
              <div className="mb-4 lg:hidden">
                <BrandMark size="sm" />
              </div>
              <h1 className="font-display text-[28px] font-bold tracking-tight text-ink">{title}</h1>
              <p className="mt-1.5 text-[15px] text-ink-muted">{subtitle}</p>
            </div>
            <Card variant="subtle" padding="lg">
              {children}
            </Card>
          </div>
        </div>
      </div>
    </div>
  </PageTransition>
);

const ConfigWarning: React.FC = () =>
  !isSupabaseConfigured ? (
    <div
      role="note"
      className="mb-5 flex items-start gap-3 rounded-xl border border-status-warning-border bg-status-warning-bg p-3.5 text-[13.5px] text-status-warning"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">Supabase Auth Not Configured</p>
        <p className="mt-0.5 leading-relaxed">
          Set <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
          <code className="font-mono">frontend/.env</code> to enable sign-in.
        </p>
      </div>
    </div>
  ) : null;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supabase) {
      setError('Authentication client is unavailable because Supabase is not configured.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      navigate(from, { replace: true });
    } catch {
      setError('Unable to complete sign-in. Please verify your network connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to SakshyaSetu"
      subtitle="Access your private cyber fraud evidence workspaces"
    >
      <ConfigWarning />
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg p-3.5 text-[14px] text-status-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          required
          placeholder="investigator@example.org"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="flex items-center justify-end">
          <Link to="/forgot-password" className="text-[14px] font-medium text-accent-bright hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          variant="neon"
          size="lg"
          className="w-full"
          loading={loading}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Sign In
        </Button>

        <p className="pt-1 text-center text-[14.5px] text-ink-muted">
          Need an account?{' '}
          <Link to="/register" className="font-semibold text-accent-bright hover:underline">
            Create an investigator account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!supabase) {
      setError('Registration requires Supabase Auth configuration.');
      return;
    }

    setLoading(true);
    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      setSuccess(
        'Account created. Check your email inbox to confirm your address before signing in.'
      );
    } catch {
      setError('Registration request failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your SakshyaSetu account"
      subtitle="Cases and uploaded evidence remain strictly private to your account"
    >
      <ConfigWarning />
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg p-3.5 text-[14px] text-status-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-status-verified-border bg-status-verified-bg p-3.5 text-[14px] text-status-verified"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <Input
          label="Full name"
          type="text"
          required
          placeholder="Dr. Ananya Rao"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          required
          placeholder="investigator@example.org"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          hint="Minimum 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <Button
          type="submit"
          variant="neon"
          size="lg"
          className="w-full"
          loading={loading}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Create Account
        </Button>

        <p className="pt-1 text-center text-[14.5px] text-ink-muted">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-accent-bright hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supabase) {
      setError('Supabase Auth is not configured.');
      return;
    }
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } catch {
      setError('Unable to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We will send a secure recovery link to your registered email"
    >
      <ConfigWarning />
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg p-3.5 text-[14px] text-status-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {sent && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-status-verified-border bg-status-verified-bg p-3.5 text-[14px] text-status-verified"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>If that address exists, a password reset link has been sent.</span>
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Button type="submit" variant="neon" size="lg" className="w-full" loading={loading}>
          Send Reset Link
        </Button>

        <p className="pt-1 text-center text-[14.5px] text-ink-muted">
          <Link to="/login" className="font-semibold text-accent-bright hover:underline">
            Return to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supabase) {
      setError('Supabase Auth is not configured.');
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      navigate('/login');
    } catch {
      setError('Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="Set a strong password for your account">
      <ConfigWarning />
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg p-3.5 text-[14px] text-status-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <Input
          label="New password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Input
          label="Confirm new password"
          type="password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        <Button type="submit" variant="neon" size="lg" className="w-full" loading={loading}>
          Update Password
        </Button>
      </form>
    </AuthShell>
  );
};
