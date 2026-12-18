import { Routes, Route, Link, Navigate } from 'react-router-dom';
import { useAuth } from './features/auth/AuthContext.jsx';
import AiDisclosure from './components/AiDisclosure.jsx';
import { Background, Button, Loading, buttonClass } from './components/ui.jsx';
import VoiceConsent from './pages/VoiceConsent.jsx';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NewMemorial from './pages/NewMemorial.jsx';
import MemorialPage from './pages/MemorialPage.jsx';
import Profile from './features/memorials/Profile.jsx';
import Settings from './features/memorials/Settings.jsx';
import Library from './features/memories/Library.jsx';
import Chat from './features/chat/Chat.jsx';
import Voice from './features/voice/Voice.jsx';

function Private({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  return user ? children : <Navigate to="/login" replace />;
}

function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="glass sticky top-0 z-10 rounded-none border-x-0 border-t-0">
      <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="font-display text-2xl font-semibold tracking-[0.3em] text-violet-50">NIRVANA</Link>
        {user ? (
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="text-sm font-medium text-violet-200">Dashboard</Link>
            <Button variant="secondary" onClick={() => logout().catch(() => {})}>Sign out</Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-violet-200">Sign in</Link>
            <Link to="/register" className={buttonClass()}>Get started</Link>
          </div>
        )}
      </nav>
    </header>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Background />
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/voice-consent/:token" element={<VoiceConsent />} />
          <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
          <Route path="/memorials/new" element={<Private><NewMemorial /></Private>} />
          <Route path="/memorials/:id" element={<Private><MemorialPage /></Private>}>
            <Route index element={<Profile />} />
            <Route path="memories" element={<Library />} />
            <Route path="chat" element={<Chat />} />
            <Route path="voice" element={<Voice />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<p className="p-8 text-center">Page not found.</p>} />
        </Routes>
      </main>
      <AiDisclosure />
    </div>
  );
}
