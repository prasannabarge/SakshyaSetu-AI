import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  FolderOpen,
  ArrowRight,
  FileCheck2,
  Activity,
  FileSearch,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { DashboardSummary } from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { CreateCaseModal } from '../../components/cases/CreateCaseModal';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useTheme } from '../../hooks/useTheme';
import { CASE_STATUS_LABELS, INCIDENT_TYPE_LABELS, formatDateTime } from '../../utils/format';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await sakshyaApi.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const isDark = resolvedTheme === 'dark';

  return (
    <PageTransition className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
            Command Overview
          </p>
          <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
            Investigation Dashboard
          </h1>
          <p className="mt-1.5 text-support text-ink-muted">
            Monitor active cases, evidence ingestion status, and entity verification workload.
          </p>
        </div>
        <Button
          variant="neon"
          size="md"
          leftIcon={<Plus className="h-4.5 w-4.5" />}
          onClick={() => setCreateOpen(true)}
        >
          New Case
        </Button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadSummary} />}

      {loading ? (
        <LoadingState label="Loading workspace metrics..." />
      ) : summary ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Card variant="interactive" padding="md">
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-medium text-ink-muted">Total Cases</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent-border bg-accent-subtle text-accent-bright">
                  <FolderOpen className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
                {summary.total_cases}
              </p>
              <p className="mt-1.5 text-[13.5px] text-ink-muted">
                {summary.open_cases} currently open
              </p>
            </Card>

            <Card variant="interactive" padding="md">
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-medium text-ink-muted">Evidence Items</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-border bg-teal-subtle text-teal">
                  <FileCheck2 className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
                {summary.total_evidence}
              </p>
              <p className="mt-1.5 text-[13.5px] text-ink-muted">
                {summary.processed_evidence} completed · {summary.partial_or_failed_evidence}{' '}
                attention
              </p>
            </Card>

            <Card variant="interactive" padding="md">
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-medium text-ink-muted">Extracted Entities</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-status-verified-border bg-status-verified-bg text-status-verified">
                  <FileSearch className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
                {summary.total_entities}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted">
                <CheckCircle2 className="h-3.5 w-3.5 text-status-verified" />
                <span>{summary.verified_entities} investigator verified</span>
              </p>
            </Card>

            <Card variant="interactive" padding="md">
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-medium text-ink-muted">Pending Verification</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-status-warning-border bg-status-warning-bg text-status-warning">
                  <Clock className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-ink">
                {summary.pending_verifications}
              </p>
              <p className="mt-1.5 text-[13.5px] text-ink-muted">
                Entities awaiting manual confirmation
              </p>
            </Card>
          </div>

          {summary.total_cases === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="No investigation cases yet"
              description="Create your first cyber fraud case to upload chat exports, receipts, CSV statements, or screenshots and begin traceable correlation."
              actionLabel="Create First Case"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7" padding="lg">
                <CardHeader
                  title="Recent Cases"
                  subtitle="Latest private workspaces owned by your account"
                  action={
                    <Link
                      to="/app/cases"
                      className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent-bright hover:underline"
                    >
                      <span>View all cases</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  }
                />
                <div className="mt-5 divide-y divide-border">
                  {summary.recent_cases.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[13px] font-semibold text-teal">
                            {item.case_number}
                          </span>
                          <Badge dot tone={item.status === 'open' ? 'accent' : 'neutral'}>
                            {CASE_STATUS_LABELS[item.status]}
                          </Badge>
                        </div>
                        <Link
                          to={`/app/cases/${item.id}`}
                          className="block truncate font-display text-[16.5px] font-semibold text-ink transition-colors hover:text-accent-bright"
                        >
                          {item.title}
                        </Link>
                        <p className="text-[13.5px] text-ink-muted">
                          {INCIDENT_TYPE_LABELS[item.incident_type]} · Updated{' '}
                          {formatDateTime(item.updated_at)}
                        </p>
                      </div>
                      <Link
                        to={`/app/cases/${item.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated px-3.5 text-[13.5px] font-medium text-ink transition-colors hover:border-accent-border hover:bg-surface-subtle"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="lg:col-span-5" padding="lg">
                <CardHeader
                  title="Evidence Processing Summary"
                  subtitle="Status breakdown from stored intake jobs"
                />
                <div className="mt-6 h-64">
                  {summary.total_evidence === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-void/50 text-center px-4 text-[14px] text-ink-muted">
                      <FileCheck2 className="h-6 w-6 text-ink-subtle" />
                      <p className="mt-2.5">Upload evidence inside a case to view job metrics.</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={summary.processing_breakdown}
                        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.10)'}
                          vertical={false}
                        />
                        <XAxis
                          dataKey="status"
                          tick={{ fontSize: 12.5, fill: isDark ? '#8B9BB4' : '#55657D' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12.5, fill: isDark ? '#8B9BB4' : '#55657D' }}
                        />
                        <Tooltip
                          contentStyle={{
                            fontSize: '13.5px',
                            borderRadius: '10px',
                            backgroundColor: isDark ? '#0B1226' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.18)',
                            color: isDark ? '#F8FAFC' : '#091024',
                          }}
                        />
                        <Bar
                          dataKey="count"
                          fill={isDark ? '#3B82F6' : '#2563EB'}
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </Card>
            </div>
          )}

          {summary.recent_activity.length > 0 && (
            <Card padding="lg">
              <CardHeader
                title="Recent Audit Activity"
                subtitle="Recorded case, upload, verification, and report operations"
                action={<Activity className="h-5 w-5 text-teal" />}
              />
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-border text-[13px] font-semibold text-ink-muted">
                      <th className="pb-3 pr-4">Action</th>
                      <th className="pb-3 pr-4">Resource</th>
                      <th className="pb-3 pr-4">Identifier</th>
                      <th className="pb-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summary.recent_activity.map((ev) => (
                      <tr key={ev.id} className="hover:bg-surface-subtle">
                        <td className="py-3 pr-4 font-mono text-[13.5px] font-medium text-ink">
                          {ev.action}
                        </td>
                        <td className="py-3 pr-4 text-ink-secondary">{ev.resource_type}</td>
                        <td className="py-3 pr-4 font-mono text-[13px] text-ink-muted">
                          {ev.resource_id.slice(0, 12)}
                        </td>
                        <td className="py-3 tabular-nums text-ink-muted">
                          {formatDateTime(ev.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      ) : null}

      <CreateCaseModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => navigate(`/app/cases/${created.id}`)}
      />
    </PageTransition>
  );
};
