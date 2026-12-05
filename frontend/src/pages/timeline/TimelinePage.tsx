import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, AlertTriangle, Check } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { TimelineEvent, TimestampPrecision } from '../../types/domain';
import { Card } from '../../components/common/Card';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useToast } from '../../hooks/useToast';
import { formatDateTime } from '../../utils/format';

const PRECISION_TONE: Record<TimestampPrecision, BadgeTone> = {
  explicit: 'verified',
  contextual: 'info',
  unknown: 'warning',
};

export const TimelinePage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const { pushToast } = useToast();

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [precisionFilter, setPrecisionFilter] = useState('');

  const loadTimeline = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const items = await sakshyaApi.listTimeline(caseId, {
        precision: precisionFilter || undefined,
      });
      setEvents(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load incident timeline.');
    } finally {
      setLoading(false);
    }
  }, [caseId, precisionFilter]);

  useEffect(() => {
    loadTimeline();
  }, [loadTimeline]);

  const handleVerify = async (ev: TimelineEvent) => {
    if (!caseId) return;
    try {
      const updated = await sakshyaApi.updateTimelineEvent(caseId, ev.id, 'verified');
      setEvents((prev) =>
        prev.map((item) =>
          item.id === updated.id ? { ...updated, evidence_filename: ev.evidence_filename } : item
        )
      );
      pushToast({ tone: 'success', title: 'Timeline entry verified' });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Verification failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const datedEvents = events.filter((e) => e.timestamp_precision !== 'unknown');
  const undatedEvents = events.filter((e) => e.timestamp_precision === 'unknown');

  return (
    <PageTransition className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
            Chronology
          </p>
          <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
            Incident Timeline
          </h1>
          <p className="mt-1.5 max-w-2xl text-support text-ink-muted">
            Chronological reconstruction distinguishing explicit timestamps, contextual dates, and
            undated records. Missing timestamps are never fabricated.
          </p>
        </div>

        <select
          aria-label="Filter by timestamp precision"
          value={precisionFilter}
          onChange={(e) => setPrecisionFilter(e.target.value)}
          className="h-11 rounded-xl border border-border-strong bg-surface-elevated px-4 text-[14.5px] font-medium text-ink shadow-xs focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="" className="bg-surface text-ink">
            All timestamp precisions
          </option>
          <option value="explicit" className="bg-surface text-ink">
            Explicit only
          </option>
          <option value="contextual" className="bg-surface text-ink">
            Contextual only
          </option>
          <option value="unknown" className="bg-surface text-ink">
            Unknown / undated only
          </option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadTimeline} />}

      {loading ? (
        <LoadingState label="Reconstructing chronological sequence..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title="No timeline events recorded"
          description="Upload WhatsApp exports, SMS logs, CSV bank statements, or PDFs to reconstruct chronological evidence events."
        />
      ) : (
        <div className="space-y-8">
          {datedEvents.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-ink-muted">
                Chronological Sequence ({datedEvents.length})
              </h2>
              <div className="relative space-y-4 border-l-2 border-accent-border pl-6">
                {datedEvents.map((ev) => (
                  <div key={ev.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[31px] top-6 h-3 w-3 rounded-full ring-4 ring-canvas ${
                        ev.timestamp_precision === 'explicit' ? 'bg-status-verified' : 'bg-status-info'
                      }`}
                    />
                    <Card variant="interactive" padding="md">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[13.5px] font-semibold text-teal">
                              {formatDateTime(ev.event_timestamp)}
                            </span>
                            <Badge dot tone={PRECISION_TONE[ev.timestamp_precision]}>
                              {ev.timestamp_precision}
                            </Badge>
                            <Badge tone="neutral">{ev.event_type}</Badge>
                            {ev.verification_status === 'verified' && (
                              <Badge dot tone="verified">
                                verified
                              </Badge>
                            )}
                          </div>
                          <h3 className="font-display text-[17px] font-semibold text-ink">
                            {ev.title}
                          </h3>
                          <p className="text-[15px] leading-relaxed text-ink-secondary">
                            {ev.description}
                          </p>
                          <p className="font-mono text-[12.5px] text-ink-muted">
                            Source: {ev.evidence_filename} ({ev.source_reference}) · Timestamp
                            source: {ev.timestamp_source}
                            {ev.raw_timestamp_text ? ` ("${ev.raw_timestamp_text}")` : ''}
                          </p>
                          {ev.has_ambiguity && ev.ambiguity_note && (
                            <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-status-warning-border bg-status-warning-bg px-3 py-2 text-[13px] text-status-warning">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>{ev.ambiguity_note}</span>
                            </div>
                          )}
                        </div>
                        {ev.verification_status !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => void handleVerify(ev)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated px-3.5 text-[13.5px] font-medium text-ink transition-colors hover:border-status-verified-border hover:bg-status-verified-bg hover:text-status-verified"
                          >
                            <Check className="h-4 w-4 text-status-verified" />
                            <span>Verify</span>
                          </button>
                        )}
                      </div>
                    </Card>
                  </div>
                ))}
              </div>
            </div>
          )}

          {undatedEvents.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-status-warning">
                Undated Evidence Records ({undatedEvents.length})
              </h2>
              <div className="space-y-3.5">
                {undatedEvents.map((ev) => (
                  <Card
                    key={ev.id}
                    padding="md"
                    className="border-status-warning-border bg-status-warning-bg"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge dot tone="warning">
                          unknown timestamp
                        </Badge>
                        <Badge tone="neutral">{ev.event_type}</Badge>
                      </div>
                      <h3 className="font-display text-[17px] font-semibold text-ink">
                        {ev.title}
                      </h3>
                      <p className="text-[15px] leading-relaxed text-ink-secondary">
                        {ev.description}
                      </p>
                      <p className="font-mono text-[12.5px] text-ink-muted">
                        Source: {ev.evidence_filename} ({ev.source_reference})
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </PageTransition>
  );
};
