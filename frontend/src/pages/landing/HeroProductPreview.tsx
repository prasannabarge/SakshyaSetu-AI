import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Share2,
  Clock,
  ShieldCheck,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Sparkles,
} from 'lucide-react';
import { cn } from '../../utils/cn';

type PreviewTab = 'graph' | 'timeline' | 'integrity';

const TABS: Array<{
  id: PreviewTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'graph', label: 'Entity Graph', icon: Share2 },
  { id: 'timeline', label: 'Timeline', icon: Clock },
  { id: 'integrity', label: 'SHA-256 Audit', icon: ShieldCheck },
];

const DEMO_FILES = [
  { name: 'whatsapp_export.txt', meta: 'Chat · Line 1–14', status: 'Completed' },
  { name: 'bank_statement.csv', meta: 'CSV · Row 2–8', status: 'Completed' },
  { name: 'payment_receipt.png', meta: 'Image · OCR Check', status: 'Verified' },
];

export const HeroProductPreview: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PreviewTab>('graph');
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);

  return (
    <div className="relative mx-auto max-w-6xl">
      {/* Ambient Neon Aura behind showcase */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -top-6 bottom-4 rounded-3xl glow-orb-violet opacity-80 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-16 -bottom-6 h-32 rounded-full glow-orb-cyan opacity-70 blur-3xl"
      />

      {/* Luminous gradient outer rim */}
      <div className="relative rounded-2xl neon-frame shadow-elevated">
        <div className="overflow-hidden rounded-[15px] bg-surface">
          {/* Application Chrome Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-void px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
              </div>
              <span className="ml-2 font-mono text-[12.5px] font-medium text-ink-secondary">
                sakshyasetu / cases / SS-2026-SYNTH / intelligence
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-border bg-teal-subtle px-2.5 py-0.5 font-mono text-[11.5px] font-medium text-teal">
                <Sparkles className="h-3 w-3" />
                Synthetic Demo Preview
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 font-mono text-[11.5px] text-ink-muted">
                <Lock className="h-3 w-3 text-accent-bright" />
                Local Rules Active
              </span>
            </div>
          </div>

          {/* 3-Pane Application Interface Layout */}
          <div className="grid lg:grid-cols-12">
            {/* Left Pane: Evidence Inventory Sidebar */}
            <div className="border-b border-border bg-sidebar p-4 lg:col-span-3 lg:border-b-0 lg:border-r">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Evidence Inventory
              </p>
              <div className="mt-2.5 space-y-1.5">
                {DEMO_FILES.map((file, idx) => {
                  const active = selectedFileIdx === idx;
                  return (
                    <button
                      key={file.name}
                      type="button"
                      onClick={() => setSelectedFileIdx(idx)}
                      className={cn(
                        'w-full rounded-xl border p-2.5 text-left transition-all',
                        active
                          ? 'border-accent-border bg-accent-subtle shadow-xs'
                          : 'border-transparent bg-transparent hover:border-border hover:bg-surface-subtle'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <FileText
                          className={cn('h-4 w-4 shrink-0', active ? 'text-teal' : 'text-ink-muted')}
                        />
                        <span className="truncate font-mono text-[12.5px] font-semibold text-ink">
                          {file.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between pl-6 text-[11.5px] text-ink-muted">
                        <span>{file.meta}</span>
                        <span className="text-status-verified font-medium">{file.status}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-border bg-surface-subtle p-3 text-[12px] text-ink-muted">
                <p className="font-semibold text-ink">Traceability Guard</p>
                <p className="mt-1 leading-relaxed">
                  Every indicator links directly to a source line, row, or page excerpt.
                </p>
              </div>
            </div>

            {/* Center Pane: Interactive Intelligence Views */}
            <div className="p-5 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
                <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-subtle p-1">
                  {TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          'relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                          isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="heroPreviewTab"
                            className="absolute inset-0 rounded-lg border border-border-strong bg-surface-elevated shadow-xs"
                            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                          />
                        )}
                        <tab.icon className={cn('relative h-3.5 w-3.5', isActive && 'text-teal')} />
                        <span className="relative">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-[12px] text-ink-muted">
                  6 nodes · 7 explainable edges
                </span>
              </div>

              <div className="mt-4 min-h-[260px]">
                <AnimatePresence mode="wait">
                  {activeTab === 'graph' && (
                    <motion.div
                      key="graph"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-4"
                    >
                      {/* Visual SVG Node-Link Graph Preview */}
                      <div className="relative overflow-hidden rounded-xl border border-border bg-void bg-grid-tech p-4">
                        <svg viewBox="0 0 560 190" className="w-full h-44" aria-hidden="true">
                          <defs>
                            <linearGradient id="edge-blue-cyan" x1="0%" y1="0%" x2="100%" y2="0%">
                              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.8" />
                              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.9" />
                            </linearGradient>
                            <linearGradient id="edge-violet" x1="0%" y1="0%" x2="100%" y2="0%">
                              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.85" />
                              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.85" />
                            </linearGradient>
                          </defs>

                          {/* Connecting relationship lines */}
                          <path d="M 150 52 C 210 52, 220 42, 270 42" stroke="url(#edge-blue-cyan)" strokeWidth="2" fill="none" />
                          <path d="M 150 52 C 205 52, 215 110, 270 110" stroke="url(#edge-violet)" strokeWidth="2" fill="none" />
                          <path d="M 150 142 C 210 142, 220 110, 270 110" stroke="url(#edge-blue-cyan)" strokeWidth="2" fill="none" />
                          <path d="M 415 42 C 445 42, 445 95, 420 148" stroke="#F59E0B" strokeWidth="1.6" strokeDasharray="5 4" fill="none" />

                          {/* Evidence Source Nodes */}
                          <g>
                            <rect x="14" y="28" width="136" height="46" rx="10" fill="#0F172A" stroke="#3B82F6" strokeOpacity="0.7" />
                            <text x="26" y="46" fill="#60A5FA" fontSize="9.5" fontFamily="JetBrains Mono, monospace">EVIDENCE FILE</text>
                            <text x="26" y="62" fill="#F8FAFC" fontSize="11.5" fontFamily="JetBrains Mono, monospace">whatsapp_export.txt</text>
                          </g>

                          <g>
                            <rect x="14" y="118" width="136" height="46" rx="10" fill="#0F172A" stroke="#22D3EE" strokeOpacity="0.7" />
                            <text x="26" y="136" fill="#22D3EE" fontSize="9.5" fontFamily="JetBrains Mono, monospace">EVIDENCE FILE</text>
                            <text x="26" y="152" fill="#F8FAFC" fontSize="11.5" fontFamily="JetBrains Mono, monospace">bank_statement.csv</text>
                          </g>

                          {/* Correlated Entity Nodes */}
                          <g>
                            <rect x="270" y="18" width="170" height="46" rx="10" fill="#111C3B" stroke="#8B5CF6" strokeOpacity="0.75" />
                            <text x="282" y="36" fill="#A78BFA" fontSize="9.5" fontFamily="JetBrains Mono, monospace">PHONE · E.164</text>
                            <text x="282" y="52" fill="#F8FAFC" fontSize="11.5" fontFamily="JetBrains Mono, monospace">+91 90000 11111</text>
                          </g>

                          <g>
                            <rect x="270" y="86" width="195" height="46" rx="10" fill="#111C3B" stroke="#22D3EE" strokeOpacity="0.75" />
                            <text x="282" y="104" fill="#22D3EE" fontSize="9.5" fontFamily="JetBrains Mono, monospace">UPI VPA · VERIFIED</text>
                            <text x="282" y="120" fill="#F8FAFC" fontSize="11.5" fontFamily="JetBrains Mono, monospace">merchant.verify@okicici</text>
                          </g>

                          <g>
                            <rect x="270" y="142" width="170" height="38" rx="9" fill="#1A1710" stroke="#F59E0B" strokeOpacity="0.7" />
                            <text x="282" y="158" fill="#FBBF24" fontSize="9" fontFamily="JetBrains Mono, monospace">CANDIDATE MATCH</text>
                            <text x="282" y="172" fill="#FEF3C7" fontSize="11" fontFamily="JetBrains Mono, monospace">A/C XXXX1234 ↔ 61234</text>
                          </g>
                        </svg>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-[12.5px]">
                          <span className="font-mono text-teal">CO_OCCURS_IN_MESSAGE</span>
                          <p className="mt-0.5 text-ink-muted">
                            Phone and UPI handle appear together in Line 1.
                          </p>
                        </div>
                        <div className="rounded-xl border border-status-warning-border bg-status-warning-bg px-3.5 py-2.5 text-[12.5px]">
                          <span className="font-mono text-status-warning">CANDIDATE_MATCH</span>
                          <p className="mt-0.5 text-ink-secondary">
                            Masked account kept separate pending review.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'timeline' && (
                    <motion.div
                      key="timeline"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3"
                    >
                      <div className="rounded-xl border border-border bg-surface-elevated p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[12.5px] font-semibold text-teal">
                            14 Mar 2026 · 10:15 UTC
                          </span>
                          <span className="rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[11.5px] font-medium text-status-verified">
                            explicit
                          </span>
                        </div>
                        <p className="mt-1.5 text-[14px] font-semibold text-ink">
                          Refund link &amp; UPI request received via chat export
                        </p>
                        <p className="mt-0.5 font-mono text-[12px] text-ink-muted">
                          Source: whatsapp_export.txt (Line 1)
                        </p>
                      </div>

                      <div className="rounded-xl border border-border bg-surface-elevated p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[12.5px] font-semibold text-teal">
                            14 Mar 2026 · 10:21 UTC
                          </span>
                          <span className="rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[11.5px] font-medium text-status-verified">
                            explicit
                          </span>
                        </div>
                        <p className="mt-1.5 text-[14px] font-semibold text-ink">
                          INR 4,500.00 transfer logged with UTR998811223344
                        </p>
                        <p className="mt-0.5 font-mono text-[12px] text-ink-muted">
                          Source: bank_statement.csv (Row 2)
                        </p>
                      </div>

                      <div className="rounded-xl border border-status-warning-border bg-status-warning-bg p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] font-semibold text-status-warning">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Timestamp Unknown
                          </span>
                          <span className="rounded-full border border-status-warning-border bg-surface px-2.5 py-0.5 text-[11.5px] font-medium text-status-warning">
                            unknown
                          </span>
                        </div>
                        <p className="mt-1.5 text-[14px] font-medium text-ink">
                          Undated slip note kept separate — never guessed or fabricated
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'integrity' && (
                    <motion.div
                      key="integrity"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3.5"
                    >
                      <div className="rounded-xl border border-border bg-surface-elevated p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14.5px] font-semibold text-ink">
                            whatsapp_export.txt
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[12px] font-medium text-status-verified">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            SHA-256 Matched
                          </span>
                        </div>
                        <p className="mt-2.5 break-all rounded-lg border border-border bg-void p-3 font-mono text-[12px] text-ink-secondary">
                          e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
                        </p>
                        <p className="mt-2.5 text-[13px] leading-relaxed text-ink-muted">
                          Verifies stored bytes match intake digest. Does not certify pre-intake
                          authenticity or third-party truthfulness.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-border bg-surface-subtle p-3">
                          <p className="text-[12px] text-ink-muted">Bucket Isolation</p>
                          <p className="mt-1 font-mono text-[13px] font-semibold text-ink">
                            Private · RLS Active
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-surface-subtle p-3">
                          <p className="text-[12px] text-ink-muted">AI Processing</p>
                          <p className="mt-1 font-mono text-[13px] font-semibold text-teal">
                            Opt-In Policy Only
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Right Pane: Provenance Inspector */}
            <div className="border-t border-border bg-sidebar p-4 lg:col-span-3 lg:border-t-0 lg:border-l">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Provenance Inspector
              </p>
              <div className="mt-3 space-y-3 text-[12.5px]">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">Selected File</p>
                  <p className="mt-0.5 font-mono font-semibold text-ink">
                    {DEMO_FILES[selectedFileIdx].name}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">Normalized Entity</p>
                  <p className="mt-0.5 font-mono font-semibold text-teal">
                    merchant.verify@okicici
                  </p>
                  <p className="mt-1 text-[11.5px] text-ink-muted">
                    Basis: rule:known_upi_psp
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <p className="text-[11px] text-ink-muted">Source Excerpt</p>
                  <p className="mt-1 font-mono text-[11.5px] leading-relaxed text-ink-secondary">
                    &ldquo;...send verification to merchant.verify@okicici or call +91 90000
                    11111...&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
