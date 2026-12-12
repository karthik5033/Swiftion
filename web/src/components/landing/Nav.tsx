import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

const NAV_LINKS = [
  { label: 'Product', to: '/#product', hash: 'product' },
  { label: 'Results', to: '/#results', hash: 'results' },
  { label: 'Architecture', to: '/architecture' },
  { label: 'Simulation', to: '/simulation' },
  { label: 'Docs', to: '/docs' },
  { label: 'GitHub', to: '/github' },
] as const;

function RushLessMark() {
  return (
    <svg
      width="24"
      height="22"
      viewBox="0 0 24 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M7.5 1.5L13 4.68V11.04L7.5 14.22L2 11.04V4.68L7.5 1.5Z"
        style={{ stroke: 'rgb(var(--fg))' }}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 7.78L22 10.96V17.32L16.5 20.5L11 17.32V10.96L16.5 7.78Z"
        style={{ fill: 'rgb(var(--glow) / 0.16)', stroke: 'rgb(var(--glow))' }}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleHashClick = (hash?: string) => {
    setMenuOpen(false);
    if (hash && pathname === '/') {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'glass border-x-0 border-t-0 border-b border-edge'
          : 'on-dark bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-fg font-semibold tracking-[-0.02em] text-lg rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
        >
          <RushLessMark />
          <span>RushLess</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 rounded-full border border-edge bg-fg/[0.03] px-2 py-1 backdrop-blur">
          {NAV_LINKS.map((item) => {
            const active = !('hash' in item) && pathname === item.to;
            return 'hash' in item ? (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => handleHashClick(item.hash)}
                className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] text-fg/85 hover:bg-fg/[0.06] hover:text-fg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
              >
                {item.label}
              </Link>
            ) : (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow ${
                  active
                    ? 'bg-fg/[0.12] text-fg font-medium'
                    : 'text-fg/85 hover:bg-fg/[0.06] hover:text-fg'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 whitespace-nowrap">
          <ThemeToggle />
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-fg/90 hover:text-fg hover:bg-fg/5 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            Sign in
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-4 py-2 text-[13px] font-medium bg-fg text-night hover:bg-fg/90 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            Open control room
          </Link>
        </div>

        <div className="flex lg:hidden items-center gap-2 whitespace-nowrap">
          <Link
            to="/login"
            className="inline-flex min-h-[40px] items-center justify-center px-3.5 py-2 text-sm font-medium bg-fg text-night rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            Control room
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="inline-flex h-10 w-10 items-center justify-center text-fg hover:bg-fg/10 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden border-t border-edge bg-night-2/95 backdrop-blur-xl px-4 sm:px-6 py-4 space-y-3">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = !('hash' in item) && pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => handleHashClick('hash' in item ? item.hash : undefined)}
                  className={`flex min-h-[40px] items-center py-2 text-sm rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow ${
                    active ? 'text-glow font-medium' : 'text-fg/90 hover:text-haze'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="pt-2 border-t border-edge flex items-center gap-3">
            <ThemeToggle className="shrink-0" />
            <Link
              to="/login"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-[40px] w-full items-center justify-center px-3.5 py-2 text-sm font-medium border border-edge text-fg rounded-full hover:bg-fg/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
            >
              Sign in
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
