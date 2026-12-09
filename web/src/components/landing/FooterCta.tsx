import { Link } from 'react-router-dom';

export function FooterCta() {
  return (
    <>
      <section className="border-b border-line bg-paper">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[112px] flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-[560px]">
            <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
              Inspect a live Bengaluru shift in the control room
            </h2>
            <p className="mt-3 text-base leading-[1.6] text-slate">
              Compare the baseline ghost fleet against Swiftion across all 7 scenarios, trigger monsoon chaos, and verify reproducible seeds.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center justify-center px-5 py-3 text-sm font-medium bg-ink text-paper hover:bg-ink/90 rounded-[6px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
            >
              Open control room
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-paper">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-ink">Swiftion</div>
            <div className="text-sm text-faint">Built for Code Red 2026</div>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate">
            <a
              href="#product"
              className="inline-flex min-h-[40px] items-center hover:text-ink rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Product
            </a>
            <a
              href="#how-it-works"
              className="inline-flex min-h-[40px] items-center hover:text-ink rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              How it works
            </a>
            <a
              href="#safety"
              className="inline-flex min-h-[40px] items-center hover:text-ink rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Safety
            </a>
            <a
              href="#copilot"
              className="inline-flex min-h-[40px] items-center hover:text-ink rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Copilot
            </a>
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center text-teal hover:underline rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              Control room
            </Link>
          </nav>

          <div className="text-sm text-faint">© 2026 Swiftion</div>
        </div>
      </footer>
    </>
  );
}
