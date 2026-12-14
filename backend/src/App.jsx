import { useCallback, useEffect, useState } from 'react';
import { session } from './api';
import AuthForm from './components/AuthForm';
import Events from './components/Events';
import Bookings from './components/Bookings';
import Dashboard from './components/Dashboard';

function getViewFromPath() {
  const path = window.location.pathname;
  if (path === '/dashboard') return 'dashboard';
  if (path === '/bookings') return 'bookings';
  return 'events';
}

function navigate(view) {
  const paths = { events: '/', bookings: '/bookings', dashboard: '/dashboard' };
  window.history.pushState({ view }, '', paths[view]);
}

export default function App() {
  const [user, setUser] = useState(session.user);
  const [view, setView] = useState(() => getViewFromPath());
  const [toast, setToast] = useState(null);

  useEffect(() => {
    function onPopState(e) {
      const stateView = e.state?.view;
      setView(stateView || getViewFromPath());
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const notify = useCallback((message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const logout = () => { session.clear(); setUser(null); navigate('events'); };
  if (!user) return <AuthForm onAuth={setUser} />;

  const isAdmin = user.role === 'admin';
  const tab = (id) => `rounded-full px-4 py-1.5 text-sm font-bold ${view === id ? 'bg-ink text-white' : 'hover:bg-ink/10'}`;

  const handleNav = (targetView) => {
    if (targetView === 'dashboard' && !isAdmin) return;
    setView(targetView);
    navigate(targetView);
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-mist/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="brand-logo">Mindjam</span>
          <nav className="flex items-center gap-1">
            <button className={tab('events')} onClick={() => handleNav('events')}>Events</button>
            <button className={tab('bookings')} onClick={() => handleNav('bookings')}>My bookings</button>
            {isAdmin && <button className={tab('dashboard')} onClick={() => handleNav('dashboard')}>Dashboard</button>}
            <span className="ml-3 hidden text-sm sm:inline">{user.name}{isAdmin && ' (admin)'}</span>
            <button className="btn-ghost ml-2" onClick={logout}>Log out</button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        {view === 'events' ? <Events isAdmin={isAdmin} notify={notify} /> :
         view === 'bookings' ? <Bookings notify={notify} /> :
         <Dashboard notify={notify} />}
      </main>
      {toast && (
        <div role="status" className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-xl ${toast.isError ? 'bg-red-600' : 'bg-ink'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
