import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Upload, FileText, Eye, Download, RefreshCw, AlertCircle, ArrowRight } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { CaseRecord, EvidenceCategory, EvidenceFile } from '../../types/domain';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Select } from '../../components/common/FormControls';
import { Modal } from '../../components/common/Modal';
import { ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useToast } from '../../hooks/useToast';
import { EVIDENCE_CATEGORY_LABELS, formatBytes, formatDateTime } from '../../utils/format';

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf', '.txt', '.csv'];
const MAX_CLIENT_BYTES = 20 * 1024 * 1024;

const CATEGORY_OPTIONS = (Object.keys(EVIDENCE_CATEGORY_LABELS) as EvidenceCategory[]).map(
  (key) => ({
    value: key,
    label: EVIDENCE_CATEGORY_LABELS[key],
  })
);

export const EvidenceUploadPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const { pushToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [caseItem, setCaseItem] = useState<CaseRecord | null>(null);
  const [evidence, setEvidence] = useState<EvidenceFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [category, setCategory] = useState<EvidenceCategory>('whatsapp_chat');
  const [runAi, setRunAi] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const [previewItem, setPreviewItem] = useState<EvidenceFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const [c, list] = await Promise.all([
        sakshyaApi.getCase(caseId),
        sakshyaApi.listEvidence(caseId),
      ]);
      setCaseItem(c);
      setEvidence(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load evidence files.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const validateAndUpload = async (file: File) => {
    if (!caseId) return;
    setUploadError('');

    const extMatch = file.name.toLowerCase().match(/\.[a-z0-9]+$/);
    const ext = extMatch ? extMatch[0] : '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setUploadError(
        `Unsupported file extension "${ext || 'none'}". Supported: ${ALLOWED_EXTENSIONS.join(', ')}`
      );
      return;
    }
    if (file.size === 0) {
      setUploadError('Cannot upload an empty file.');
      return;
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setUploadError('File exceeds the 20 MB single-upload limit.');
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const created = await sakshyaApi.uploadEvidence(
        caseId,
        file,
        category,
        Boolean(caseItem?.ai_processing_enabled && runAi),
        setProgress
      );
      setEvidence((prev) => [created, ...prev]);
      pushToast({
        tone: created.processing_status === 'partial' ? 'info' : 'success',
        title: `Ingested ${created.original_filename}`,
        description: `SHA-256 recorded · Status: ${created.processing_status}`,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Evidence upload failed.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void validateAndUpload(file);
  };

  const handleOpenPreview = async (item: EvidenceFile) => {
    if (!caseId) return;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setPreviewItem(item);
    if (item.mime_type.startsWith('image/')) {
      try {
        const blob = await sakshyaApi.downloadEvidenceBlob(caseId, item.id);
        setPreviewUrl(URL.createObjectURL(blob));
      } catch {
        pushToast({ tone: 'error', title: 'Unable to load authenticated image preview' });
      }
    }
  };

  const handleDownload = async (item: EvidenceFile) => {
    if (!caseId) return;
    try {
      const blob = await sakshyaApi.downloadEvidenceBlob(caseId, item.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.original_filename;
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

  const handleReprocess = async (item: EvidenceFile, useAi: boolean) => {
    if (!caseId) return;
    setReprocessingId(item.id);
    try {
      const updated = await sakshyaApi.reprocessEvidence(caseId, item.id, useAi);
      setEvidence((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
      pushToast({
        tone: 'success',
        title: 'Reprocessing completed',
        description: `${updated.original_filename} · ${updated.processing_status}`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Reprocess failed',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setReprocessingId(null);
    }
  };

  if (loading) return <LoadingState label="Loading evidence intake workspace..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;

  return (
    <PageTransition className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-[13px] font-semibold text-teal">{caseItem?.case_number}</p>
          <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
            Evidence Upload &amp; Intake
          </h1>
          <p className="mt-1.5 text-support text-ink-muted">
            Supported formats: JPG, JPEG, PNG, PDF, TXT (WhatsApp exports), and structured CSV up to
            20 MB.
          </p>
        </div>
        <Link
          to={`/app/cases/${caseId}/intelligence`}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface-elevated px-4 text-[14px] font-semibold text-ink shadow-xs transition-all hover:-translate-y-[1px] hover:border-accent-border"
        >
          <span>Inspect Extracted Intelligence</span>
          <ArrowRight className="h-4 w-4 text-teal" />
        </Link>
      </div>

      <Card padding="lg">
        <div className="grid gap-5 md:grid-cols-2">
          <Select
            label="Evidence source category"
            value={category}
            onChange={(e) => setCategory(e.target.value as EvidenceCategory)}
            options={CATEGORY_OPTIONS}
          />

          <div className="flex items-end">
            <label className="flex w-full items-start gap-3 rounded-xl border border-border bg-surface-subtle p-3.5 text-[14px] text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={runAi}
                disabled={!caseItem?.ai_processing_enabled}
                onChange={(e) => setRunAi(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-border-strong"
              />
              <span>
                <span className="block font-semibold text-ink">
                  Also invoke Gemini AI structured extraction
                </span>
                <span className="mt-0.5 block text-[13px] text-ink-muted">
                  {caseItem?.ai_processing_enabled
                    ? 'Case policy permits explicit external AI extraction.'
                    : 'Disabled by case policy. Enable in Case Settings to opt in.'}
                </span>
              </span>
            </label>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`mt-6 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all duration-200 ${
            dragActive
              ? 'border-teal bg-accent-subtle scale-[1.005]'
              : 'border-border-strong bg-void/50 hover:border-accent-border hover:bg-accent-subtle/40'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-accent-border bg-accent-subtle text-accent-bright">
            <Upload className="h-6 w-6" />
          </div>
          <p className="mt-4 font-display text-[17px] font-semibold text-ink">
            Drag and drop an evidence file here, or browse from disk
          </p>
          <p className="mt-1.5 text-[14.5px] text-ink-muted">
            Files are validated by signature, hashed with SHA-256, and stored privately.
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,.txt,.csv"
            className="hidden"
            aria-label="Choose evidence file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void validateAndUpload(f);
              e.target.value = '';
            }}
          />
          <div className="mt-5">
            <Button
              size="md"
              variant="neon"
              loading={uploading}
              onClick={() => inputRef.current?.click()}
            >
              Select Evidence File
            </Button>
          </div>

          {uploading && (
            <div className="mt-5 w-full max-w-sm">
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full bg-gradient-to-r from-accent-bright to-teal transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-[13.5px] tabular-nums text-ink-muted">
                Uploading &amp; running intake pipeline... {progress}%
              </p>
            </div>
          )}
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg px-4 py-3 text-[14px] text-status-danger"
          >
            <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}
      </Card>

      <Card padding="lg">
        <CardHeader
          title={`Ingested Evidence Files (${evidence.length})`}
          subtitle="All stored files remain private and authenticated"
        />

        {evidence.length === 0 ? (
          <p className="mt-5 text-[15px] text-ink-muted">No files uploaded to this case yet.</p>
        ) : (
          <div className="mt-5 space-y-3.5">
            {evidence.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface-elevated p-4 transition-colors hover:border-border-glow"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4.5 w-4.5 text-teal shrink-0" />
                    <span className="truncate font-display text-[15.5px] font-semibold text-ink">
                      {ev.original_filename}
                    </span>
                    <Badge tone="neutral">{EVIDENCE_CATEGORY_LABELS[ev.evidence_category]}</Badge>
                    <Badge
                      dot
                      tone={
                        ev.processing_status === 'completed'
                          ? 'verified'
                          : ev.processing_status === 'partial'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {ev.processing_status}
                    </Badge>
                    {ev.ocr_status !== 'not_applicable' && (
                      <Badge tone={ev.ocr_status === 'completed' ? 'info' : 'warning'}>
                        OCR: {ev.ocr_status}
                      </Badge>
                    )}
                  </div>
                  <p className="font-mono text-[12.5px] text-ink-muted">
                    SHA-256: {ev.sha256_hash.slice(0, 24)}... · {formatBytes(ev.byte_size)} ·{' '}
                    {formatDateTime(ev.uploaded_at)}
                  </p>
                  {typeof ev.metadata_json?.ocr_note === 'string' && (
                    <p className="text-[13px] text-status-warning">{ev.metadata_json.ocr_note}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Eye className="h-4 w-4" />}
                    onClick={() => void handleOpenPreview(ev)}
                  >
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<RefreshCw className="h-4 w-4" />}
                    loading={reprocessingId === ev.id}
                    onClick={() =>
                      void handleReprocess(ev, Boolean(caseItem?.ai_processing_enabled && runAi))
                    }
                  >
                    Reprocess
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Download className="h-4 w-4" />}
                    onClick={() => void handleDownload(ev)}
                  >
                    Download
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(previewItem)}
        onClose={() => {
          setPreviewItem(null);
          if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
          }
        }}
        title={previewItem?.original_filename || 'Evidence Preview'}
        subtitle={
          previewItem ? `${previewItem.mime_type} · ${formatBytes(previewItem.byte_size)}` : ''
        }
        size="lg"
      >
        {previewItem && (
          <div className="space-y-4">
            {previewUrl && (
              <div className="max-h-80 overflow-auto rounded-xl border border-border bg-void p-3">
                <img
                  src={previewUrl}
                  alt={previewItem.original_filename}
                  className="mx-auto max-h-72 object-contain"
                />
              </div>
            )}
            <div>
              <p className="text-[14px] font-semibold text-ink-secondary">Extracted Text Excerpt</p>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-void p-4 font-mono text-[13px] leading-relaxed text-ink">
                {previewItem.extracted_text || 'No extracted text available for this file.'}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  );
};
