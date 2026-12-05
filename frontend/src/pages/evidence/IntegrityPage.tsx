import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, RefreshCw, Copy, Info } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { AuditEvent, IntegrityItem } from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useToast } from '../../hooks/useToast';
import { formatBytes, formatDateTime } from '../../utils/format';

export const IntegrityPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const { pushToast } = useToast();

  const [items, setItems] = useState<IntegrityItem[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const [intList, auditList] = await Promise.all([
        sakshyaApi.listIntegrity(caseId),
        sakshyaApi.listCaseAudit(caseId),
      ]);
      setItems(intList);
      setAuditEvents(auditList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load integrity records.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerify = async (evidenceId: string) => {
    if (!caseId) return;
    setVerifyingId(evidenceId);
    try {
      const updated = await sakshyaApi.verifyEvidenceIntegrity(caseId, evidenceId);
      setItems((prev) => prev.map((it) => (it.evidence_id === evidenceId ? updated : it)));
      const auditList = await sakshyaApi.listCaseAudit(caseId);
      setAuditEvents(auditList);
      const status = updated.latest_verification?.verification_status;
      pushToast({
        tone: status === 'matched' ? 'success' : 'error',
        title:
          status === 'matched'
            ? 'SHA-256 verification matched'
            : 'SHA-256 integrity discrepancy detected',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Verification check failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      pushToast({ tone: 'info', title: 'SHA-256 hash copied to clipboard' });
    } catch {
      pushToast({ tone: 'error', title: 'Clipboard access unavailable' });
    }
  };

  if (loading) return <LoadingState label="Loading integrity & audit records..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;

  return (
    <PageTransition className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
          Chain of Custody Support
        </p>
        <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
          Integrity &amp; Audit Workspace
        </h1>
        <p className="mt-1.5 text-support text-ink-muted">
          SHA-256 bit-level verification and operational audit history for this case.
        </p>
      </div>

      <div className="flex items-start gap-3.5 rounded-2xl border border-accent-border bg-accent-subtle p-5 text-[14.5px] text-ink-secondary shadow-xs">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent-bright" />
        <div>
          <p className="font-display text-[16px] font-semibold text-ink">
            Scope of SHA-256 Integrity Verification
          </p>
          <p className="mt-1 leading-relaxed">
            SHA-256 verifies whether stored file bytes differ from the cryptographic digest
            recorded when the file entered SakshyaSetu. It does <strong>not</strong> prove that the
            file was authentic prior to intake or that the claims inside screenshots or chats are
            factually true.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No evidence integrity records yet"
          description="Upload evidence files to record SHA-256 intake hashes and verify storage integrity."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-border bg-surface-subtle text-[13px] font-semibold text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Evidence File</th>
                  <th className="px-5 py-3.5">Recorded SHA-256 Digest</th>
                  <th className="px-5 py-3.5">Latest Verification</th>
                  <th className="px-5 py-3.5">Checked At</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => {
                  const st = item.latest_verification?.verification_status;
                  return (
                    <tr key={item.evidence_id} className="hover:bg-surface-subtle">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-ink">{item.original_filename}</div>
                        <div className="mt-0.5 text-[13px] text-ink-muted">
                          {item.mime_type} · {formatBytes(item.byte_size)}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <code className="rounded-lg border border-border bg-void px-2.5 py-1 font-mono text-[12.5px] text-ink">
                            {item.recorded_sha256}
                          </code>
                          <button
                            type="button"
                            aria-label="Copy SHA-256 hash"
                            onClick={() => void copyHash(item.recorded_sha256)}
                            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          dot
                          tone={st === 'matched' ? 'verified' : st ? 'danger' : 'neutral'}
                        >
                          {st || 'not_verified'}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 tabular-nums text-[13.5px] text-ink-muted">
                        {formatDateTime(item.latest_verification?.checked_at || item.uploaded_at)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<RefreshCw className="h-4 w-4" />}
                          loading={verifyingId === item.evidence_id}
                          onClick={() => void handleVerify(item.evidence_id)}
                        >
                          Verify Now
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card padding="lg">
        <CardHeader
          title={`Case Audit Log (${auditEvents.length})`}
          subtitle="Metadata-only operation history (raw evidence and secrets are never logged)"
        />
        {auditEvents.length === 0 ? (
          <p className="mt-5 text-[15px] text-ink-muted">No audit events recorded.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="border-b border-border text-[13px] font-semibold text-ink-muted">
                  <th className="pb-3 pr-4">Action</th>
                  <th className="pb-3 pr-4">Resource</th>
                  <th className="pb-3 pr-4">Details</th>
                  <th className="pb-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-surface-subtle">
                    <td className="py-3 pr-4 font-mono text-[13.5px] font-medium text-ink">
                      {ev.action}
                    </td>
                    <td className="py-3 pr-4 text-ink-secondary">{ev.resource_type}</td>
                    <td className="py-3 pr-4 font-mono text-[12.5px] text-ink-muted">
                      {JSON.stringify(ev.details_json)}
                    </td>
                    <td className="py-3 tabular-nums text-[13.5px] text-ink-muted">
                      {formatDateTime(ev.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </PageTransition>
  );
};
