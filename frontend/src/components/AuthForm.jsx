import { useState } from 'react';
import { api, session } from '../api';

/** Event categories with professional styling data */
const CATEGORIES = [
  {
    id: 'concert',
    name: 'Concerts',
    tag: 'LIVE MUSIC',
    desc: 'Neon Nights · Electronic Bass · World Stadium Tours',
    accentFrom: 'rgba(139, 92, 246, 0.22)',
    accentTo: 'rgba(236, 72, 153, 0.12)',
    badgeClass: 'bg-purple-500/15 text-purple-800 border-purple-500/25',
  },
  {
    id: 'sports',
    name: 'Sports',
    tag: 'STADIUM & ARENA',
    desc: 'Live Cricket · Football Derbies · Arena Championships',
    accentFrom: 'rgba(16, 185, 129, 0.22)',
    accentTo: 'rgba(20, 184, 166, 0.12)',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/25',
  },
  {
    id: 'tech',
    name: 'Tech Events',
    tag: 'DEV & HACKATHONS',
    desc: 'DevSummits · AI Keynotes · Global Hackathons',
    accentFrom: 'rgba(91, 61, 245, 0.22)',
    accentTo: 'rgba(6, 182, 212, 0.12)',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 border-indigo-500/25',
  },
  {
    id: 'Standup',
    name: 'Stanup Shows',
    tag: 'BIG TOP SHOW',
    desc: 'Acrobats · Illusions · Under-the-Big-Tent Magic',
    accentFrom: 'rgba(245, 158, 11, 0.22)',
    accentTo: 'rgba(236, 72, 153, 0.12)',
    badgeClass: 'bg-amber-500/15 text-amber-800 border-amber-500/25',
  },
];

/** Combined register / login form. */
export default function AuthForm({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedCat, setSelectedCat] = useState('concert');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await api.register(form);
      const { token, user } = await api.login({ email: form.email, password: form.password });
      session.save(token, user);
      onAuth(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const activeCategory = CATEGORIES.find((c) => c.id === selectedCat) || CATEGORIES[0];

  return (
    <div className="jam-login-bg min-h-screen w-full relative overflow-x-clip flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
      {/* Subtle architectural grid overlay */}
      <div className="jam-grid-pattern fixed inset-0 pointer-events-none opacity-80" aria-hidden="true" />

      {/* Ambient glow orb */}
      <div
        className="fixed w-72 h-72 rounded-full blur-3xl pointer-events-none animate-pulse-glow -z-0"
        style={{
          top: '12%',
          left: '8%',
          background: 'radial-gradient(circle, rgba(91,61,245,0.22), transparent 70%)',
        }}
        aria-hidden="true"
      />

      {/* Main Responsive Two-Column Container */}
      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left / Showcase Column: Mind Jam Event Suite */}
        <section className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 px-3.5 py-1 text-xs font-semibold tracking-wider uppercase text-ink/70 shadow-sm backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-violet" />
              Mind Jam Box Office · Live Ticketing Suite
            </div>

            <h1 className="text-3xl sm:text-4xl xl:text-5xl font-extrabold tracking-tight text-ink leading-[1.12]">
              Book live moments.{' '}
              <span className="bg-gradient-to-r from-violet via-pink-500 to-cyan-500 bg-clip-text text-transparent">
                Keep every stub.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-ink/65 max-w-xl leading-relaxed">
              Reserve seats across concerts, stadium sports, developer summits, and big-top performances with instant seat counts and digital ticket stubs.
            </p>
          </div>

          {/* Active Category Spotlight Ticket */}
          <div
            className="relative rounded-3xl border border-ink/10 bg-white/85 backdrop-blur-md p-5 sm:p-6 shadow-lg transition-all duration-300"
            style={{
              backgroundImage: `linear-gradient(135deg, ${activeCategory.accentFrom}, ${activeCategory.accentTo})`,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${activeCategory.badgeClass}`}>
                {activeCategory.tag}
              </span>
              <span className="text-xs font-semibold text-ink/50 font-mono">
                STUB #{activeCategory.id.toUpperCase()}-2026
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-ink">{activeCategory.name}</div>
            <p className="mt-1 text-xs sm:text-sm text-ink/70">{activeCategory.desc}</p>
          </div>

          {/* Clean 2x2 Showcase Cards Grid (No overlapping or clipping) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            {CATEGORIES.map((cat) => {
              const isSelected = cat.id === selectedCat;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`text-left rounded-2xl border p-4 transition-all duration-200 backdrop-blur-sm ${
                    isSelected
                      ? 'border-violet bg-white shadow-md ring-2 ring-violet/20 -translate-y-0.5'
                      : 'border-ink/10 bg-white/70 hover:bg-white/95 hover:border-ink/20 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold tracking-widest uppercase text-ink/45">
                      {cat.tag}
                    </span>
                    {isSelected && (
                      <span className="h-2 w-2 rounded-full bg-violet" aria-hidden="true" />
                    )}
                  </div>
                  <div className="mt-1.5 text-base font-bold text-ink">{cat.name}</div>
                  <div className="mt-1 text-xs text-ink/60 line-clamp-2 leading-relaxed">
                    {cat.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right / Auth Card Column */}
        <section className="lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none">
          <div className="glass-card rounded-3xl p-6 sm:p-8 w-full">
            <div className="text-center mb-6">
              <div className="brand-logo">mind jam</div>
              <p className="brand-tagline text-sm mt-1.5">
                Find a show, pick your seats count, keep the stub.
              </p>
            </div>

            {/* Mode Segmented Toggle */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-ink/5 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`rounded-xl py-2 text-xs sm:text-sm font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-ink shadow-sm'
                    : 'text-ink/60 hover:text-ink'
                }`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`rounded-xl py-2 text-xs sm:text-sm font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-white text-ink shadow-sm'
                    : 'text-ink/60 hover:text-ink'
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === 'register' && (
                <div className="form-group">
                  <input
                    id="name"
                    type="text"
                    placeholder=" "
                    required
                    className="field peer"
                    value={form.name}
                    onChange={set('name')}
                  />
                  <label htmlFor="name">Full name</label>
                </div>
              )}

              <div className="form-group">
                <input
                  id="email"
                  type="email"
                  placeholder=" "
                  required
                  autoComplete="email"
                  className="field peer"
                  value={form.email}
                  onChange={set('email')}
                />
                <label htmlFor="email">Email address</label>
              </div>

              <div className="form-group">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder=" "
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="field peer pr-16"
                  value={form.password}
                  onChange={set('password')}
                />
                <label htmlFor="password">Password</label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-violet hover:bg-violet/10 transition-colors"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {error && <p className="auth-error">{error}</p>}

              <button className="btn-primary w-full py-3" type="submit" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Register'}
              </button>

              <p className="auth-switch pt-2">
                {mode === 'login' ? 'New here? ' : 'Have an account? '}
                <span
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setError('');
                  }}
                >
                  {mode === 'login' ? 'Create an account' : 'Log in'}
                </span>
              </p>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}