import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  FolderOpen,
  LogOut,
  FileSearch,
  Clock,
  Share2,
  FileCheck2,
  FileText,
  Upload,
  Scale,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../utils/cn';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { BrandMark } from '../common/BrandMark';
import { ThemeSwitcher } from '../common/ThemeSwitcher';

const ROUTE_TITLES: Record<string, string> = {
  upload: 'Evidence Upload',
  intelligence: 'Intelligence Workspace',
  timeline: 'Incident Timeline',
  graph: 'Relationship Graph',
  integrity: 'Integrity & Audit',
  reports: 'Investigation Reports',
};

export const AppLayout: React.FC = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { caseId } = useParams<{ caseId: string }>();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const mainNav = [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/cases', label: 'Cases', icon: FolderOpen, end: false },
  ];

  const caseNav = caseId
    ? [
        { to: `/app/cases/${caseId}`, label: 'Case Overview', icon: FolderOpen, end: true },
        { to: `/app/cases/${caseId}/upload`, label: 'Evidence Upload', icon: Upload, end: false },
        {
          to: `/app/cases/${caseId}/intelligence`,
          label: 'Intelligence Workspace',
          icon: FileSearch,
          end: false,
        },
        { to: `/app/cases/${caseId}/timeline`, label: 'Incident Timeline', icon: Clock, end: false },
        { to: `/app/cases/${caseId}/graph`, label: 'Relationship Graph', icon: Share2, end: false },
        {
          to: `/app/cases/${caseId}/integrity`,
          label: 'Integrity & Audit',
          icon: FileCheck2,
          end: false,
        },
        { to: `/app/cases/${caseId}/reports`, label: 'Reports', icon: FileText, end: false },
      ]
    : [];

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.replace(/^\/app\/?/, '').split('/').filter(Boolean);
    const crumbs: Array<{ label: string; to?: string }> = [{ label: 'Workspace', to: '/app' }];
    if (parts[0] === 'cases') {
      crumbs.push({ label: 'Cases', to: '/app/cases' });
      if (parts[1]) {
        crumbs.push({ label: 'Case Dossier', to: `/app/cases/${parts[1]}` });
      }
      if (parts[2] && ROUTE_TITLES[parts[2]]) {
        crumbs.push({ label: ROUTE_TITLES[parts[2]] });
      }
    } else if (parts.length === 0) {
      crumbs.push({ label: 'Dashboard' });
    }
    return crumbs;
  }, [location.pathname]);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-ink border-r border-border">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link
          to="/"
          onClick={() => setDrawerOpen(false)}
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright"
        >
          <BrandMark size="sm" showTagline />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        <div className="space-y-1">
          <p className="px-3 text-[11.5px] font-semibold uppercase tracking-wider text-ink-subtle">
            Workspace
          </p>
          {mainNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                cn(
                  'relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-medium transition-all duration-150',
                  isActive
                    ? 'bg-accent-subtle text-ink border border-accent-border shadow-xs'
                    : 'text-ink-muted border border-transparent hover:bg-surface-subtle hover:text-ink'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActivePill"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-accent-bright to-teal"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  )}
                  <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-teal' : 'text-ink-subtle')} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>

        {caseNav.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 text-[11.5px] font-semibold uppercase tracking-wider text-ink-subtle">
              Active Investigation
            </p>
            {caseNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-medium transition-all duration-150',
                    isActive
                      ? 'bg-accent-subtle text-ink border border-accent-border shadow-xs'
                      : 'text-ink-muted border border-transparent hover:bg-surface-subtle hover:text-ink'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="sidebarCaseActivePill"
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-accent-bright to-teal"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      />
                    )}
                    <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-teal' : 'text-ink-subtle')} />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        )}
      </nav>

      <div className="border-t border-border p-4 space-y-3">
        <div className="rounded-xl border border-border bg-surface-subtle p-3.5 text-[12.5px] leading-relaxed text-ink-secondary">
          <div className="flex items-center gap-2 font-semibold text-ink">
            <Scale className="h-4 w-4 shrink-0 text-teal" />
            <span>Investigation Support</span>
          </div>
          <p className="mt-1 text-ink-muted">
            Correlation supports evidence review and never determines legal guilt.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-surface p-2.5">
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-ink">
              {user?.email || 'Investigator'}
            </p>
            <p className="text-[11.5px] text-teal">Authenticated session</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      <aside className="hidden lg:block lg:w-72 lg:shrink-0">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-72 shadow-elevated"
            >
              {SidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="min-w-0 flex-1 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-header backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open workspace navigation"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink hover:bg-surface-muted lg:hidden"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[14px] truncate">
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <React.Fragment key={`${crumb.label}-${idx}`}>
                      {idx > 0 && <ChevronRight className="h-4 w-4 shrink-0 text-ink-subtle" />}
                      {crumb.to && !isLast ? (
                        <Link
                          to={crumb.to}
                          className="font-medium text-ink-muted transition-colors hover:text-ink"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className={cn('truncate', isLast ? 'font-semibold text-ink' : 'text-ink-muted')}>
                          {crumb.label}
                        </span>
                      )}
                    </React.Fragment>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <ThemeSwitcher idSuffix="app-nav" compact />
              <Link
                to="/app/cases"
                className="hidden sm:inline-flex h-9 items-center rounded-xl border border-border bg-surface-subtle px-3.5 text-[13.5px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                All Cases
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-grid-tech opacity-30"
          />
          <div className="relative mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
};
