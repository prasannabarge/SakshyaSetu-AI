import React, { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { BrandMark } from '../common/BrandMark';
import { ThemeSwitcher } from '../common/ThemeSwitcher';
import { cn } from '../../utils/cn';

const NAV_LINKS = [
  { href: '/#capabilities', label: 'Capabilities', id: 'capabilities' },
  { href: '/#workflow', label: 'Workflow', id: 'workflow' },
  { href: '/#privacy', label: 'Privacy & Integrity', id: 'privacy' },
  { href: '/#architecture', label: 'Architecture', id: 'architecture' },
];

export const PublicLayout: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isLanding = location.pathname === '/';

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-header backdrop-blur-xl">
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo & Wordmark */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="shrink-0 whitespace-nowrap rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
          >
            <BrandMark size="md" />
          </Link>

          {/* Center: Single-line Primary Navigation */}
          <nav
            aria-label="Primary"
            className="hidden min-w-0 items-center justify-center gap-1 xl:gap-2 lg:flex"
          >
            {NAV_LINKS.map((item) => {
              const active = isLanding && location.hash === `#${item.id}`;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={cn(
                    'relative shrink-0 whitespace-nowrap rounded-lg px-2.5 xl:px-3 py-1.5 text-[14.5px] font-medium leading-5 transition-colors duration-150',
                    active
                      ? 'text-ink after:absolute after:inset-x-2.5 after:-bottom-0.5 after:h-[2px] after:rounded-full after:bg-gradient-to-r after:from-accent-bright after:to-teal'
                      : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right: Compact Theme Switcher & Single-line Auth Actions */}
          <div className="hidden shrink-0 items-center gap-2 xl:gap-2.5 lg:flex">
            <ThemeSwitcher idSuffix="public-nav" />

            {user ? (
              <Link
                to="/app"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 px-3.5 text-[14px] font-medium text-white border border-blue-400/30 shadow-xs transition-all duration-150 hover:-translate-y-[1px] hover:brightness-110 active:translate-y-0"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cn(
                    'inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-3 text-[14.5px] font-medium transition-colors duration-150',
                    location.pathname === '/login'
                      ? 'bg-surface-subtle text-ink'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  )}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 px-3.5 text-[14px] font-semibold text-white border border-blue-400/35 shadow-xs transition-all duration-150 hover:-translate-y-[1px] hover:brightness-110 active:translate-y-0"
                >
                  <span>Create Account</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile & Tablet Controls */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <ThemeSwitcher idSuffix="public-nav-mobile" compact />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink transition-colors hover:bg-surface-muted"
            >
              {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-border bg-surface lg:hidden"
            >
              <div className="space-y-1.5 px-4 py-4">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-lg px-3.5 py-2.5 text-[15px] font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                  {user ? (
                    <Link
                      to="/app"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[14.5px] font-semibold text-white"
                    >
                      <span>Open Workspace</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        onClick={() => setMobileOpen(false)}
                        className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong bg-surface-subtle px-4 text-[14.5px] font-medium text-ink"
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setMobileOpen(false)}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 text-[14.5px] font-semibold text-white"
                      >
                        <span>Create Account</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
};
