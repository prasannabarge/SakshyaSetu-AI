import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, FolderOpen, ArrowRight } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { CaseRecord } from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { CreateCaseModal } from '../../components/cases/CreateCaseModal';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { CASE_STATUS_LABELS, INCIDENT_TYPE_LABELS, formatDateTime } from '../../utils/format';

export const CasesListPage: React.FC = () => {
  const navigate = useNavigate();
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await sakshyaApi.listCases({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      setCases(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch cases.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
            Case Management
          </p>
          <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
            Investigation Cases
          </h1>
          <p className="mt-1.5 text-support text-ink-muted">
            Manage isolated evidence cases, retention policies, and AI processing consent.
          </p>
        </div>
        <Button
          variant="neon"
          leftIcon={<Plus className="h-4.5 w-4.5" />}
          onClick={() => setCreateOpen(true)}
        >
          New Case
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3.5">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4.5 w-4.5 text-ink-muted" />
          <input
            type="search"
            aria-label="Search cases"
            placeholder="Search by case number or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-xl border border-border-strong bg-surface-elevated pl-10 pr-4 text-[15px] text-ink shadow-xs placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
        </div>
        <select
          aria-label="Filter by case status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 rounded-xl border border-border-strong bg-surface-elevated px-4 text-[14.5px] font-medium text-ink shadow-xs focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="" className="bg-surface text-ink">
            All statuses
          </option>
          <option value="open" className="bg-surface text-ink">
            Open
          </option>
          <option value="in_review" className="bg-surface text-ink">
            In Review
          </option>
          <option value="archived" className="bg-surface text-ink">
            Archived
          </option>
          <option value="closed" className="bg-surface text-ink">
            Closed
          </option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCases} />}

      {loading ? (
        <LoadingState label="Loading cases..." />
      ) : cases.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="No matching cases found"
          description="Create a new investigation case or adjust your status and search filters."
          actionLabel="Create Case"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14.5px]">
              <thead className="border-b border-border bg-surface-subtle text-[13px] font-semibold text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Case Number</th>
                  <th className="px-5 py-3.5">Title</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Evidence</th>
                  <th className="px-5 py-3.5">AI Policy</th>
                  <th className="px-5 py-3.5">Updated</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cases.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-surface-subtle">
                    <td className="px-5 py-4 font-mono text-[13.5px] font-semibold text-teal">
                      {c.case_number}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        to={`/app/cases/${c.id}`}
                        className="font-semibold text-ink transition-colors hover:text-accent-bright"
                      >
                        {c.title}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-ink-secondary">
                      {INCIDENT_TYPE_LABELS[c.incident_type]}
                    </td>
                    <td className="px-5 py-4">
                      <Badge dot tone={c.status === 'open' ? 'accent' : 'neutral'}>
                        {CASE_STATUS_LABELS[c.status]}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 font-medium tabular-nums text-ink-secondary">
                      {c.evidence_count ?? 0}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={c.ai_processing_enabled ? 'teal' : 'neutral'}>
                        {c.ai_processing_enabled ? 'AI Opt-In' : 'Local Only'}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 tabular-nums text-[13.5px] text-ink-muted">
                      {formatDateTime(c.updated_at)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/app/cases/${c.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated px-3.5 text-[13.5px] font-medium text-ink transition-colors hover:border-accent-border hover:bg-surface-subtle"
                      >
                        <span>Workspace</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <CreateCaseModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => navigate(`/app/cases/${created.id}`)}
      />
    </PageTransition>
  );
};
