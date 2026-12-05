import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Flag, XCircle, GitMerge, Split, RefreshCw, Search, FileSearch } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { ExtractedEntity, VerificationStatus } from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useToast } from '../../hooks/useToast';
import { VERIFICATION_LABELS } from '../../utils/format';

const VERIFICATION_TONE: Record<VerificationStatus, BadgeTone> = {
  verified: 'verified',
  pending: 'neutral',
  needs_review: 'warning',
  rejected: 'danger',
};

export const IntelligenceWorkspacePage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const { pushToast } = useToast();

  const [entities, setEntities] = useState<ExtractedEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<ExtractedEntity | null>(null);

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [correlating, setCorrelating] = useState(false);

  const loadEntities = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const items = await sakshyaApi.listEntities(caseId, {
        entity_type: typeFilter || undefined,
        verification_status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setEntities(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load extracted entities.');
    } finally {
      setLoading(false);
    }
  }, [caseId, typeFilter, statusFilter, search]);

  useEffect(() => {
    loadEntities();
  }, [loadEntities]);

  const candidateGroups = useMemo(() => {
    const groups = new Map<string, ExtractedEntity[]>();
    for (const ent of entities) {
      if (ent.resolution_status === 'candidate_duplicate' && ent.resolution_group_id) {
        const list = groups.get(ent.resolution_group_id) || [];
        list.push(ent);
        groups.set(ent.resolution_group_id, list);
      }
    }
    return Array.from(groups.entries()).filter(([, items]) => items.length >= 2);
  }, [entities]);

  const handleVerify = async (entity: ExtractedEntity, nextStatus: VerificationStatus) => {
    if (!caseId) return;
    try {
      const updated = await sakshyaApi.updateEntity(caseId, entity.id, {
        human_verification_status: nextStatus,
      });
      setEntities((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      if (selected?.id === updated.id) {
        setSelected({ ...updated, evidence_filename: entity.evidence_filename });
      }
      pushToast({ tone: 'success', title: `Marked as ${VERIFICATION_LABELS[nextStatus]}` });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Verification update failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleResolveGroup = async (
    items: ExtractedEntity[],
    action: 'merge' | 'keep_separate'
  ) => {
    if (!caseId || items.length < 2) return;
    try {
      await sakshyaApi.resolveEntities(caseId, {
        primary_entity_id: items[0].id,
        duplicate_entity_ids: items.slice(1).map((i) => i.id),
        action,
        reason:
          action === 'merge'
            ? 'Confirmed matching real-world identifier by investigator'
            : 'Confirmed distinct entities despite partial similarity',
      });
      pushToast({
        tone: 'success',
        title: action === 'merge' ? 'Candidate entities linked' : 'Entities kept separate',
      });
      await loadEntities();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Resolution action failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleCorrelate = async () => {
    if (!caseId) return;
    setCorrelating(true);
    try {
      await sakshyaApi.correlateCase(caseId);
      await loadEntities();
      pushToast({ tone: 'success', title: 'Case correlation & duplicate check refreshed' });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Correlation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCorrelating(false);
    }
  };

  return (
    <PageTransition className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
            Extraction &amp; Resolution
          </p>
          <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
            Evidence Intelligence Workspace
          </h1>
          <p className="mt-1.5 text-support text-ink-muted">
            Verify extracted indicators, inspect source snippets, and resolve candidate duplicates.
          </p>
        </div>
        <Button
          variant="secondary"
          size="md"
          leftIcon={<RefreshCw className="h-4 w-4" />}
          loading={correlating}
          onClick={() => void handleCorrelate()}
        >
          Re-Run Correlation
        </Button>
      </div>

      {candidateGroups.length > 0 && (
        <Card className="border-status-warning-border bg-status-warning-bg" padding="lg">
          <CardHeader
            title={`Ambiguous Candidate Matches Requiring Review (${candidateGroups.length})`}
            subtitle="SakshyaSetu never auto-merges uncertain matches. Review and decide below."
          />
          <div className="mt-4 space-y-3">
            {candidateGroups.map(([gid, items]) => (
              <div
                key={gid}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {items.map((item) => (
                      <Badge key={item.id} tone="warning">
                        {item.display_label} ({item.evidence_filename || item.source_reference})
                      </Badge>
                    ))}
                  </div>
                  <p className="text-[13.5px] text-ink-muted">{items[0].resolution_reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<GitMerge className="h-4 w-4" />}
                    onClick={() => void handleResolveGroup(items, 'merge')}
                  >
                    Merge
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Split className="h-4 w-4" />}
                    onClick={() => void handleResolveGroup(items, 'keep_separate')}
                  >
                    Keep Separate
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3.5">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4.5 w-4.5 text-ink-muted" />
          <input
            type="search"
            aria-label="Search extracted entities"
            placeholder="Filter by phone, UPI ID, UTR, URL, or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-xl border border-border-strong bg-surface-elevated pl-10 pr-4 text-[15px] text-ink shadow-xs placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
        </div>
        <select
          aria-label="Filter by entity type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-11 rounded-xl border border-border-strong bg-surface-elevated px-4 text-[14.5px] font-medium text-ink shadow-xs focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="" className="bg-surface text-ink">
            All entity types
          </option>
          <option value="phone" className="bg-surface text-ink">
            Phone
          </option>
          <option value="upi_id" className="bg-surface text-ink">
            UPI ID
          </option>
          <option value="transaction_id" className="bg-surface text-ink">
            Transaction ID
          </option>
          <option value="amount" className="bg-surface text-ink">
            Amount
          </option>
          <option value="url" className="bg-surface text-ink">
            URL
          </option>
          <option value="email" className="bg-surface text-ink">
            Email
          </option>
          <option value="bank_account" className="bg-surface text-ink">
            Bank Account
          </option>
          <option value="ifsc" className="bg-surface text-ink">
            IFSC
          </option>
          <option value="person_name" className="bg-surface text-ink">
            Person / Alias
          </option>
        </select>
        <select
          aria-label="Filter by verification status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 rounded-xl border border-border-strong bg-surface-elevated px-4 text-[14.5px] font-medium text-ink shadow-xs focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="" className="bg-surface text-ink">
            All verification states
          </option>
          <option value="pending" className="bg-surface text-ink">
            Pending Review
          </option>
          <option value="verified" className="bg-surface text-ink">
            Verified
          </option>
          <option value="needs_review" className="bg-surface text-ink">
            Needs Review
          </option>
          <option value="rejected" className="bg-surface text-ink">
            Rejected
          </option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadEntities} />}

      {loading ? (
        <LoadingState label="Loading extracted entities..." />
      ) : entities.length === 0 ? (
        <EmptyState
          icon={<FileSearch className="h-6 w-6" />}
          title="No extracted entities match these filters"
          description="Upload chat logs, bank CSVs, receipts, or PDFs to populate traceable entity records."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card padding="none" className="overflow-hidden lg:col-span-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[14px]">
                <thead className="border-b border-border bg-surface-subtle text-[13px] font-semibold text-ink-muted">
                  <tr>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Normalized Value</th>
                    <th className="px-4 py-3.5">Source Trace</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5">Verification</th>
                    <th className="px-4 py-3.5 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {entities.map((ent) => (
                    <tr
                      key={ent.id}
                      onClick={() => setSelected(ent)}
                      className={`cursor-pointer transition-colors hover:bg-surface-subtle ${
                        selected?.id === ent.id ? 'bg-accent-subtle' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5 font-mono text-[12.5px] font-semibold uppercase text-ink-secondary">
                        {ent.entity_type}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium text-ink">
                        <div className="break-all">{ent.display_label}</div>
                        {ent.resolution_status !== 'standalone' && (
                          <span className="mt-0.5 block font-sans text-[12px] text-teal">
                            {ent.resolution_status}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-ink-muted">
                        <div className="truncate max-w-[160px] font-medium text-ink-secondary">
                          {ent.evidence_filename || 'Evidence'}
                        </div>
                        <div className="font-mono text-[12.5px]">{ent.source_reference}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={ent.extraction_method === 'gemini_ai' ? 'info' : 'neutral'}>
                          {ent.extraction_method}
                        </Badge>
                        <div className="mt-1 text-[12px] text-ink-muted">
                          {ent.validation_status}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge dot tone={VERIFICATION_TONE[ent.human_verification_status]}>
                          {VERIFICATION_LABELS[ent.human_verification_status]}
                        </Badge>
                      </td>
                      <td
                        className="px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Verify entity"
                            aria-label="Verify entity"
                            onClick={() => void handleVerify(ent, 'verified')}
                            className="rounded-lg p-1.5 text-status-verified transition-colors hover:bg-status-verified-bg"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Flag for review"
                            aria-label="Flag entity for review"
                            onClick={() => void handleVerify(ent, 'needs_review')}
                            className="rounded-lg p-1.5 text-status-warning transition-colors hover:bg-status-warning-bg"
                          >
                            <Flag className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Reject extraction"
                            aria-label="Reject extraction"
                            onClick={() => void handleVerify(ent, 'rejected')}
                            className="rounded-lg p-1.5 text-status-danger transition-colors hover:bg-status-danger-bg"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="lg:col-span-4">
            <Card variant="neon" className="lg:sticky lg:top-24" padding="lg">
              <CardHeader
                title="Source Provenance Inspector"
                subtitle="Select any row to verify raw text context"
              />
              {selected ? (
                <div className="mt-5 space-y-4 text-[14px]">
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Normalized Value</p>
                    <p className="mt-1 break-all font-mono font-semibold text-teal">
                      {selected.normalized_value}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Raw Extracted Value</p>
                    <p className="mt-1 break-all font-mono text-ink-secondary">
                      {selected.raw_value}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">
                      Source File &amp; Location
                    </p>
                    <p className="mt-1 text-ink">
                      {selected.evidence_filename} ·{' '}
                      <span className="font-mono">{selected.source_reference}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Source Snippet</p>
                    <pre className="mt-1.5 whitespace-pre-wrap rounded-xl border border-border bg-void p-3.5 font-mono text-[12.5px] leading-relaxed text-ink">
                      {selected.source_snippet}
                    </pre>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">
                      Confidence Basis &amp; Model Label
                    </p>
                    <p className="mt-1 font-mono text-[12.5px] text-ink-secondary">
                      {selected.confidence_basis} (model: {selected.model_confidence_label})
                    </p>
                  </div>
                  {selected.resolution_reason && (
                    <div>
                      <p className="text-[12.5px] font-medium text-ink-muted">
                        Entity Resolution Note
                      </p>
                      <p className="mt-1 text-ink-secondary">{selected.resolution_reason}</p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-5 text-[14.5px] leading-relaxed text-ink-muted">
                  Click an extracted entity row to inspect its source snippet, validation rule, and
                  resolution history.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
    </PageTransition>
  );
};
