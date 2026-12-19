import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { login, register } from '../services/auth';

function Field({ icon: Icon, ...props }) {
  return (
    <div className="relative">
      <Icon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-4)] pointer-events-none" />
      <input
        {...props}
        className="w-full h-10 pl-10 pr-3 rounded-xl border border-[var(--border)] bg-[var(--soft)]/70 text-[13px] text-[var(--text)] placeholder:text-[var(--text-4)] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
      />
    </div>
  );
}

export default function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }));
    setError('');
  };

  const switchMode = next => {
    setMode(next);
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await register(form);
      else await login(form);
      window.location.reload();
    } catch (submitError) {
      setError(String(submitError?.message || submitError));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-[var(--surface)] welcome-canvas">
      <div className="w-full max-w-[360px]">
        <div className="flex flex-col items-center mb-6 select-none">
          <img src="/devnexes-logo.png" alt="Devnexes AI" className="w-12 h-12 object-contain mb-3 animate-logo-float" />
          <h1 className="font-display text-[24px] font-semibold tracking-[-0.02em] text-[var(--text)] leading-none">
            Devnexes AI
          </h1>
          <p className="text-[12px] text-[var(--text-3)] mt-1.5">Your agentic workspace</p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)]/95 backdrop-blur-md p-5 shadow-[var(--composer-shadow)]">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--soft)] mb-4">
            {[['login', 'Sign in'], ['register', 'Create account']].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => switchMode(value)}
                className={`h-8 rounded-lg text-[12px] font-medium transition-all cursor-pointer ${
                  mode === value
                    ? 'bg-[var(--panel)] text-[var(--text)] shadow-2xs'
                    : 'text-[var(--text-3)] hover:text-[var(--text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-2.5">
            {mode === 'register' && (
              <Field
                icon={User}
                type="text"
                placeholder="Your name"
                value={form.name}
                onChange={event => update('name', event.target.value)}
                autoComplete="name"
                autoFocus
              />
            )}
            <Field
              icon={Mail}
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={event => update('email', event.target.value)}
              autoComplete="email"
              autoFocus={mode === 'login'}
            />
            <div className="relative">
              <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-4)] pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder={mode === 'register' ? 'Password (8+ characters)' : 'Password'}
                value={form.password}
                onChange={event => update('password', event.target.value)}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                className="w-full h-10 pl-10 pr-10 rounded-xl border border-[var(--border)] bg-[var(--soft)]/70 text-[13px] text-[var(--text)] placeholder:text-[var(--text-4)] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(previous => !previous)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-4)] hover:text-[var(--text-2)] transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-1.5 px-2.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-[11.5px] text-rose-600 dark:text-rose-300">
                <AlertCircle size={13} className="shrink-0 mt-0.5" />
                <span className="min-w-0 break-words">{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`w-full h-10 mt-1 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                busy
                  ? 'bg-blue-600/70 text-white cursor-wait'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-900/20 active:scale-[0.99] cursor-pointer'
              }`}
            >
              {busy ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Please wait…</span>
                </>
              ) : (
                <>
                  <span>{mode === 'register' ? 'Create account' : 'Sign in'}</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          <p className="mt-4 text-[10.5px] leading-snug text-center text-[var(--text-4)]">
            Private by design · your account and chats stay on this device
          </p>
        </div>
      </div>
    </div>
  );
}
