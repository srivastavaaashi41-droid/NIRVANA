import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { Alert, Button, Card, Field } from '../components/ui.jsx';

// One screen for all four email steps: sign in, register, enter code, reset password.
export default function AuthPage({ mode }) {
  const { user, login, verifyEmail } = useAuth();
  const [step, setStep] = useState(mode === 'register' ? 'register' : 'login');
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (user) return <Navigate to="/dashboard" replace />;

  const go = (next) => { setStep(next); setError(''); setNotice(''); };

  async function run(action) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); } catch (err) {
      setError(err.message);
      if (err.code === 'EMAIL_NOT_VERIFIED') { setStep('verify'); setCooldown(60); }
    }
    setBusy(false);
  }

  const submit = (e) => {
    e.preventDefault();
    const email = form.email.trim();
    if (step === 'login') return run(() => login({ email, password: form.password }));
    if (step === 'register') return run(async () => { await api.register({ ...form, email }); setNotice(`We emailed a 6-digit code to ${email}.`); setStep('verify'); setCooldown(60); });
    if (step === 'verify') return run(() => verifyEmail({ email, password: form.password, code: form.code.trim() }));
    if (step === 'forgot') return run(async () => { await api.post('/auth/forgot-password', { email }); setNotice('If that account exists, a code is on its way.'); setStep('reset'); setCooldown(60); });
    return run(async () => {
      await api.post('/auth/reset-password', { email, code: form.code.trim(), password: form.password });
      setForm({ ...form, password: '', code: '' });
      go('login');
      setNotice('Password changed. Please sign in.');
    });
  };

  const resend = () => run(async () => {
    await api.post(step === 'reset' ? '/auth/forgot-password' : '/auth/resend-code', { email: form.email.trim() });
    setNotice('A new code has been sent.');
    setCooldown(60);
  });

  const titles = { login: 'Welcome back', register: 'Create your account', verify: 'Check your email', forgot: 'Reset your password', reset: 'Choose a new password' };
  const needsCode = step === 'verify' || step === 'reset';

  return (
    <div className="page-in mx-auto max-w-md px-4 py-12">
      <Card className="glow">
        <h1 className="text-4xl text-violet-50">{titles[step]}</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {step === 'register' && <Field label="Your name" value={form.name} onChange={set('name')} required maxLength={80} autoComplete="name" />}
          <Field label="Email" type="email" value={form.email} onChange={set('email')} required autoComplete="email" disabled={needsCode} />
          {needsCode && (
            <Field label="6-digit code" value={form.code} onChange={set('code')} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
              autoComplete="one-time-code" hint="The code expires in 10 minutes." />
          )}
          {step !== 'forgot' && (
            <Field label={step === 'reset' ? 'New password' : 'Password'} type="password" value={form.password} onChange={set('password')} required minLength={8}
              autoComplete={step === 'login' ? 'current-password' : 'new-password'} hint={step === 'verify' ? 'Enter the password you registered with.' : step === 'login' ? '' : 'At least 8 characters.'} />
          )}
          <Alert>{error}</Alert>
          <Alert tone="success">{notice}</Alert>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Please wait…' : { login: 'Sign in', register: 'Send my code', verify: 'Verify and continue', forgot: 'Send reset code', reset: 'Change password' }[step]}
          </Button>
        </form>
        {needsCode && (
          <Button variant="secondary" className="mt-3 w-full" onClick={resend} disabled={busy || cooldown > 0}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </Button>
        )}
        <p className="mt-5 space-y-1 text-center text-sm text-violet-200/80">
          {step === 'login' && <><button className="underline" onClick={() => go('forgot')}>Forgot password?</button><br /><Link to="/register" className="underline">New here? Create an account</Link></>}
          {step !== 'login' && <button className="underline" onClick={() => go('login')}>Back to sign in</button>}
        </p>
      </Card>
    </div>
  );
}
