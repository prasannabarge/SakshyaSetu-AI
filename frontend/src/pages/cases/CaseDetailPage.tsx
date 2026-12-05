import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Upload,
  FileSearch,
  Clock,
  Share2,
  FileCheck2,
  FileText,
  Trash2,
  Pencil,
  ArrowRight,
} from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type {
  CaseRecord,
  CaseStatus,
  EvidenceFile,
  IncidentType,
  RetentionPolicy,
} from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input, Select, Textarea } from '../../components/common/FormControls';
import { ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useToast } from '../../hooks/useToast';
import {
  CASE_STATUS_LABELS,
  EVIDENCE_CATEGORY_LABELS,
  INCIDENT_TYPE_LABELS,
  formatBytes,
  formatDateTime,
} from '../../utils/format';

export const CaseDetailPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [caseItem, setCaseItem] = useState<CaseRecord | null>(null);
  const [evidence, setEvidence] = useState<EvidenceFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState<CaseStatus>('open');
  const [editIncidentType, setEditIncidentType] = useState<IncidentType>('upi_fraud');
  const [editRetention, setEditRetention] = useState<RetentionPolicy>('standard_90d');
  const [editDescription, setEditDescription] = useState('');
  const [editAiEnabled, setEditAiEnabled] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmNumber, setConfirmNumber] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const [c, evList] = await Promise.all([
        sakshyaApi.getCase(caseId),
        sakshyaApi.listEvidence(caseId),
      ]);
      setCaseItem(c);
      setEvidence(evList);
      setEditTitle(c.title);
      setEditStatus(c.status);
      setEditIncidentType(c.incident_type);
      setEditRetention(c.retention_policy);
      setEditDescription(c.description || '');
      setEditAiEnabled(c.ai_processing_enabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load case details.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseId) return;
    setSaving(true);
    try {
      const updated = await sakshyaApi.updateCase(caseId, {
        title: editTitle.trim(),
        status: editStatus,
        incident_type: editIncidentType,
        retention_policy: editRetention,
        description: editDescription.trim(),
        ai_processing_enabled: editAiEnabled,
      });
      setCaseItem(updated);
      setEditOpen(false);
      pushToast({ tone: 'success', title: 'Case metadata updated' });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseId || !caseItem) return;
    setDeleting(true);
    try {
      await sakshyaApi.deleteCase(caseId, confirmNumber.trim());
      pushToast({ tone: 'info', title: `Case ${caseItem.case_number} permanently deleted` });
      navigate('/app/cases');
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Unable to delete case',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState label="Loading case workspace..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;
  if (!caseItem) return null;

  const moduleLinks = [
    {
      to: `/app/cases/${caseItem.id}/upload`,
      icon: Upload,
      title: 'Upload Evidence',
      desc: 'Add chats, screenshots, CSVs, and PDFs with SHA-256 intake.',
      accentClass: 'bg-accent-subtle text-accent-bright border-accent-border',
    },
    {
      to: `/app/cases/${caseItem.id}/intelligence`,
      icon: FileSearch,
      title: 'Intelligence Workspace',
      desc: 'Inspect extracted entities, verify matches, and resolve duplicates.',
      accentClass: 'bg-teal-subtle text-teal border-teal-border',
    },
    {
      to: `/app/cases/${caseItem.id}/timeline`,
      icon: Clock,
      title: 'Incident Timeline',
      desc: 'Review chronological events with explicit vs. unknown timestamps.',
      accentClass: 'bg-status-info-bg text-status-info border-status-info-border',
    },
    {
      to: `/app/cases/${caseItem.id}/graph`,
      icon: Share2,
      title: 'Relationship Graph',
      desc: 'Explore co-occurring entities and source-backed edge provenance.',
      accentClass: 'bg-violet-subtle text-violet-neon border-violet-border',
    },
    {
      to: `/app/cases/${caseItem.id}/integrity`,
      icon: FileCheck2,
      title: 'Integrity & Audit',
      desc: 'Verify SHA-256 hashes and review case audit history.',
      accentClass: 'bg-status-verified-bg text-status-verified border-status-verified-border',
    },
    {
      to: `/app/cases/${caseItem.id}/reports`,
      icon: FileText,
      title: 'PDF Reports',
      desc: 'Generate printable investigation-support dossiers.',
      accentClass: 'bg-status-warning-bg text-status-warning border-status-warning-border',
    },
  ];

  return (
    <PageTransition className="space-y-8">
      <div className="neon-frame rounded-2xl shadow-elevated">
        <div className="relative overflow-hidden rounded-[15px] bg-void p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-grid-tech opacity-65" />
          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-md border border-teal-border bg-teal-subtle px-2.5 py-0.5 font-mono text-[13px] font-semibold text-teal">
                  {caseItem.case_number}
                </span>
                <Badge dot tone="accent">
                  {CASE_STATUS_LABELS[caseItem.status]}
                </Badge>
                <Badge tone={caseItem.ai_processing_enabled ? 'teal' : 'neutral'}>
                  {caseItem.ai_processing_enabled ? 'AI Opt-In Active' : 'Local Rules Only'}
                </Badge>
              </div>
              <h1 className="font-display text-page font-bold tracking-tight text-ink">
                {caseItem.title}
              </h1>
              <p className="text-[14.5px] text-ink-secondary">
                {INCIDENT_TYPE_LABELS[caseItem.incident_type]} · Created{' '}
                {formatDateTime(caseItem.created_at)} · Policy:{' '}
                <span className="font-mono text-ink">{caseItem.retention_policy}</span>
              </p>
              {caseItem.description && (
                <p className="pt-1 text-[15px] leading-relaxed text-ink-secondary">
                  {caseItem.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Pencil className="h-4 w-4" />}
                onClick={() => setEditOpen(true)}
              >
                Edit Case
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {moduleLinks.map((mod) => (
          <Link
            key={mod.to}
            to={mod.to}
            className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${mod.accentClass}`}
                >
                  <mod.icon className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4.5 w-4.5 text-ink-subtle transition-transform group-hover:translate-x-1 group-hover:text-teal" />
              </div>
              <h2 className="mt-4 font-display text-[18px] font-semibold text-ink group-hover:text-accent-bright">
                {mod.title}
              </h2>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-muted">{mod.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <Card padding="lg">
        <CardHeader
          title={`Evidence Inventory (${evidence.length})`}
          subtitle="Files ingested into this private case workspace"
          action={
            <Link
              to={`/app/cases/${caseItem.id}/upload`}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-4 text-[14px] font-semibold text-white shadow-xs transition-all hover:-translate-y-[1px] hover:brightness-110"
            >
              <Upload className="h-4 w-4" />
              <span>Upload Evidence</span>
            </Link>
          }
        />

        {evidence.length === 0 ? (
          <p className="mt-5 text-[15px] text-ink-muted">
            No evidence files uploaded yet. Start by uploading chat logs, receipts, CSVs, or
            screenshots.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-border text-[13px] font-semibold text-ink-muted">
                  <th className="pb-3 pr-4">Filename</th>
                  <th className="pb-3 pr-4">Category</th>
                  <th className="pb-3 pr-4">Size</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">SHA-256 (Prefix)</th>
                  <th className="pb-3">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {evidence.map((ev) => (
                  <tr key={ev.id} className="hover:bg-surface-subtle">
                    <td className="py-3.5 pr-4 font-semibold text-ink">{ev.original_filename}</td>
                    <td className="py-3.5 pr-4 text-ink-secondary">
                      {EVIDENCE_CATEGORY_LABELS[ev.evidence_category]}
                    </td>
                    <td className="py-3.5 pr-4 tabular-nums text-ink-muted">
                      {formatBytes(ev.byte_size)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge
                        dot
                        tone={
                          ev.processing_status === 'completed'
                            ? 'verified'
                            : ev.processing_status === 'partial'
                              ? 'warning'
                              : ev.processing_status === 'failed'
                                ? 'danger'
                                : 'neutral'
                        }
                      >
                        {ev.processing_status}
                      </Badge>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-[13px] text-ink-muted">
                      {ev.sha256_hash.slice(0, 16)}...
                    </td>
                    <td className="py-3.5 tabular-nums text-[13.5px] text-ink-muted">
                      {formatDateTime(ev.uploaded_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Case Settings">
        <form onSubmit={handleSaveMetadata} className="space-y-4">
          <Input
            label="Title"
            required
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as CaseStatus)}
              options={[
                { value: 'open', label: 'Open' },
                { value: 'in_review', label: 'In Review' },
                { value: 'archived', label: 'Archived' },
                { value: 'closed', label: 'Closed' },
              ]}
            />
            <Select
              label="Incident category"
              value={editIncidentType}
              onChange={(e) => setEditIncidentType(e.target.value as IncidentType)}
              options={(Object.keys(INCIDENT_TYPE_LABELS) as IncidentType[]).map((k) => ({
                value: k,
                label: INCIDENT_TYPE_LABELS[k],
              }))}
            />
          </div>
          <Select
            label="Retention policy"
            value={editRetention}
            onChange={(e) => setEditRetention(e.target.value as RetentionPolicy)}
            options={[
              { value: 'standard_90d', label: 'Standard 90-day retention' },
              { value: 'extended_365d', label: 'Extended 365-day retention' },
              { value: 'manual_delete', label: 'Manual deletion only' },
            ]}
          />
          <Textarea
            label="Description"
            rows={3}
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
          />
          <label className="flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-3.5 text-[14px] text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={editAiEnabled}
              onChange={(e) => setEditAiEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border-strong"
            />
            <span>Enable optional Gemini AI extraction when explicitly requested on evidence</span>
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="neon" loading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Case Permanently"
        subtitle="Retention check: all evidence files, extracted entities, timelines, and reports will be permanently removed."
      >
        <form onSubmit={handleDelete} className="space-y-4">
          <p className="text-[14.5px] leading-relaxed text-ink-secondary">
            Type <span className="font-mono font-semibold text-ink">{caseItem.case_number}</span> to
            confirm deletion under policy{' '}
            <span className="font-mono">{caseItem.retention_policy}</span>.
          </p>
          <Input
            label="Confirm case number"
            required
            placeholder={caseItem.case_number}
            value={confirmNumber}
            onChange={(e) => setConfirmNumber(e.target.value)}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={deleting}
              disabled={confirmNumber.trim() !== caseItem.case_number}
            >
              Confirm Deletion
            </Button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};
