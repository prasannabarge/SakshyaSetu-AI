import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input, Select, Textarea } from '../common/FormControls';
import { sakshyaApi, type CreateCaseInput } from '../../services/sakshyaApi';
import type { CaseRecord, IncidentType, RetentionPolicy } from '../../types/domain';
import { INCIDENT_TYPE_LABELS } from '../../utils/format';
import { useToast } from '../../hooks/useToast';

interface CreateCaseModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (created: CaseRecord) => void;
}

const INCIDENT_OPTIONS = (Object.keys(INCIDENT_TYPE_LABELS) as IncidentType[]).map((key) => ({
  value: key,
  label: INCIDENT_TYPE_LABELS[key],
}));

const RETENTION_OPTIONS: Array<{ value: RetentionPolicy; label: string }> = [
  { value: 'standard_90d', label: 'Standard 90-day retention review' },
  { value: 'extended_365d', label: 'Extended 365-day retention' },
  { value: 'manual_delete', label: 'Manual deletion only' },
];

export const CreateCaseModal: React.FC<CreateCaseModalProps> = ({ open, onClose, onCreated }) => {
  const { pushToast } = useToast();
  const [title, setTitle] = useState('');
  const [incidentType, setIncidentType] = useState<IncidentType>('upi_fraud');
  const [description, setDescription] = useState('');
  const [retentionPolicy, setRetentionPolicy] = useState<RetentionPolicy>('standard_90d');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 3) {
      setError('Case title must be at least 3 characters.');
      return;
    }

    const payload: CreateCaseInput = {
      title: title.trim(),
      incident_type: incidentType,
      description: description.trim() || undefined,
      retention_policy: retentionPolicy,
      ai_processing_enabled: aiEnabled,
    };

    setSubmitting(true);
    try {
      const created = await sakshyaApi.createCase(payload);
      pushToast({
        tone: 'success',
        title: `Case ${created.case_number} created`,
        description: 'Workspace initialized with private evidence isolation.',
      });
      setTitle('');
      setDescription('');
      setAiEnabled(false);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create case.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Investigation Case"
      subtitle="Initialize a private workspace to organize and analyze cyber fraud evidence."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-[14px] text-status-danger"
          >
            {error}
          </p>
        )}

        <Input
          label="Case title"
          required
          placeholder="e.g., Suspicious UPI refund request — Synthetic Demo"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Incident category"
            value={incidentType}
            onChange={(e) => setIncidentType(e.target.value as IncidentType)}
            options={INCIDENT_OPTIONS}
          />
          <Select
            label="Retention policy"
            value={retentionPolicy}
            onChange={(e) => setRetentionPolicy(e.target.value as RetentionPolicy)}
            options={RETENTION_OPTIONS}
          />
        </div>

        <Textarea
          label="Case summary / intake notes"
          rows={3}
          placeholder="Summarize known incident context without including unnecessary third-party secrets."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <label className="flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-3.5 text-[14px] text-ink-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={aiEnabled}
            onChange={(e) => setAiEnabled(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border-strong text-accent focus:ring-accent"
          />
          <span>
            <span className="block font-semibold text-ink">
              Allow optional Gemini AI structured extraction for this case
            </span>
            <span className="mt-0.5 block text-[13px] text-ink-muted">
              Disabled by default. When disabled, only local deterministic extraction and
              correlation pipelines execute.
            </span>
          </span>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Create Case
          </Button>
        </div>
      </form>
    </Modal>
  );
};
