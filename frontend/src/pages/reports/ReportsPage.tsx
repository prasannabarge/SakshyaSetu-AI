import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileText, Download, Plus } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { CaseRecord, GeneratedReport } from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/FormControls';
import { Badge } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useToast } from '../../hooks/useToast';
import { formatBytes, formatDateTime } from '../../utils/format';

export const ReportsPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const { pushToast } = useToast();

  const [caseItem, setCaseItem] = useState<CaseRecord | null>(null);
  const [reports, setReports] = useState<GeneratedReport[]>([]);
  const [reportTitle, setReportTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const [c, list] = await Promise.all([
        sakshyaApi.getCase(caseId),
        sakshyaApi.listReports(caseId),
      ]);
      setCaseItem(c);
      setReports(list);
      setReportTitle(`Investigation Support Report — ${c.case_number}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load generated reports.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseId) return;
    setGenerating(true);
    try {
      const created = await sakshyaApi.generateReport(caseId, reportTitle.trim() || undefined);
      setReports((prev) => [created, ...prev]);
      pushToast({
        tone: 'success',
        title: 'PDF report generated',
        description: 'Includes evidence inventory, entities, timeline, and limitations.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Report generation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (rep: GeneratedReport) => {
    if (!caseId) return;
    try {
      const blob = await sakshyaApi.downloadReportBlob(caseId, rep.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${caseItem?.case_number || 'sakshyasetu'}-report.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Download failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  if (loading) return <LoadingState label="Loading report archive..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;

  return (
    <PageTransition className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="font-mono text-[13px] font-semibold text-teal">{caseItem?.case_number}</p>
        <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
          Investigation-Support PDF Reports
        </h1>
        <p className="mt-1.5 text-support text-ink-muted">
          Generate structured reports documenting evidence inventory, extracted entities,
          chronology, relationships, SHA-256 digests, verification gaps, and limitations.
        </p>
      </div>

      <Card variant="neon" padding="lg">
        <CardHeader
          title="Generate New Report"
          subtitle="Reports explicitly distinguish investigator-verified facts from unverified or AI-suggested items."
        />
        <form onSubmit={handleGenerate} className="mt-5 flex flex-wrap items-end gap-4">
          <div className="min-w-[260px] flex-1">
            <Input
              label="Report title"
              required
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            variant="neon"
            size="md"
            leftIcon={<Plus className="h-4.5 w-4.5" />}
            loading={generating}
          >
            Generate PDF Report
          </Button>
        </form>
      </Card>

      {reports.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No PDF reports generated yet"
          description="Generate a structured investigation-support PDF dossier once you have reviewed evidence and timeline records."
        />
      ) : (
        <Card padding="lg">
          <CardHeader title={`Generated Reports (${reports.length})`} />
          <div className="mt-5 divide-y divide-border">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <FileText className="h-4.5 w-4.5 text-teal" />
                    <span className="font-display text-[16px] font-semibold text-ink">
                      {rep.report_title}
                    </span>
                    <Badge tone="neutral">{formatBytes(rep.byte_size)}</Badge>
                  </div>
                  <p className="font-mono text-[12.5px] text-ink-muted">
                    SHA-256: {rep.sha256_hash.slice(0, 24)}... · Generated{' '}
                    {formatDateTime(rep.created_at)}
                  </p>
                  {rep.summary_json && (
                    <div className="flex flex-wrap gap-2 pt-1 text-[13px] text-ink-secondary">
                      <span className="rounded-md border border-border bg-surface-subtle px-2.5 py-0.5">
                        Evidence: {String(rep.summary_json.evidence_count ?? 0)}
                      </span>
                      <span className="rounded-md border border-border bg-surface-subtle px-2.5 py-0.5">
                        Entities: {String(rep.summary_json.entity_count ?? 0)}
                      </span>
                      <span className="rounded-md border border-border bg-surface-subtle px-2.5 py-0.5">
                        Pending Review: {String(rep.summary_json.pending_verifications ?? 0)}
                      </span>
                      <span className="rounded-md border border-border bg-surface-subtle px-2.5 py-0.5">
                        Undated Events: {String(rep.summary_json.undated_events ?? 0)}
                      </span>
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Download className="h-4 w-4" />}
                  onClick={() => void handleDownload(rep)}
                >
                  Download PDF
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </PageTransition>
  );
};
