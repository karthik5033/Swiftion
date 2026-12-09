import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Safety', href: '#safety' },
  { label: 'Copilot', href: '#copilot' },
] as const;

function SwiftionMark() {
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
        stroke="#1A1D21"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 7.78L22 10.96V17.32L16.5 20.5L11 17.32V10.96L16.5 7.78Z"
        fill="#E3F1EF"
        stroke="#0F6E68"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-paper/90 backdrop-blur-md border-b border-line">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a
          href="#"
          className="inline-flex items-center gap-2.5 text-ink font-semibold tracking-[-0.02em] text-lg rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
        >
          <SwiftionMark />
          <span>Swiftion</span>
        </a>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm text-slate hover:text-ink transition-colors rounded-[6px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-3.5 py-2 text-sm font-medium text-ink hover:bg-mist rounded-[6px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
          >
            Sign in
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium bg-ink text-paper hover:bg-ink/90 rounded-[6px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
          >
            Open control room
          </Link>
        </div>

        <div className="flex md:hidden items-center gap-2">
          <Link
            to="/login"
            className="inline-flex min-h-[40px] items-center justify-center px-3 py-2 text-sm font-medium bg-ink text-paper rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
          >
            Control room
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="inline-flex h-10 w-10 items-center justify-center text-ink hover:bg-mist rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-line bg-paper px-4 sm:px-6 py-4 space-y-3">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[40px] items-center py-2 text-sm text-slate hover:text-ink rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-line flex items-center gap-3">
            <Link
              to="/login"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-[40px] w-full items-center justify-center px-3.5 py-2 text-sm font-medium border border-line text-ink rounded-[6px] hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Sign in
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
