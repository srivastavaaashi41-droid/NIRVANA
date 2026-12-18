import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { Card, buttonClass } from '../components/ui.jsx';

const STEPS = [
  ['Gather', 'Stories, letters, PDFs and recordings you are allowed to use.'],
  ['Talk', 'Chat in English or Hinglish, by text or voice. Every answer shows its source.'],
  ['Stay in control', 'Private by default. Voice needs the voice owner’s spoken consent. Export or delete anytime.'],
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="page-in">
      <section className="px-4 py-28 text-center">
        <p className="text-sm uppercase tracking-[0.35em] text-gold">Beyond Memory. Beyond Time.</p>
        <h1 className="mx-auto mt-5 max-w-3xl bg-gradient-to-b from-white to-violet-300 bg-clip-text text-5xl font-medium text-transparent sm:text-7xl">Keep their stories close</h1>
        <p className="mx-auto mt-6 max-w-xl text-violet-200/80">
          A private memorial space where you can talk with an AI simulation built only from memories you saved. It never invents what it does not know.
        </p>
        <Link to={user ? '/dashboard' : '/register'} className={`${buttonClass()} mt-9 px-8 py-3 text-base`}>
          {user ? 'Open your dashboard' : 'Create a memorial'}
        </Link>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-12 sm:grid-cols-3">
        {STEPS.map(([title, body]) => (
          <Card key={title} className="lift">
            <h2 className="text-3xl text-violet-50">{title}</h2>
            <p className="mt-2 text-sm text-violet-200/70">{body}</p>
          </Card>
        ))}
      </section>
      <p className="mx-auto max-w-2xl px-4 pb-10 text-center text-sm text-violet-200/50">
        NIRVANA supports remembrance. It does not bring a person back or replace human relationships.
      </p>
    </div>
  );
}
