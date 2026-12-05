import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FileSearch,
  Clock,
  Share2,
  ShieldCheck,
  Lock,
  FileCheck2,
  FileText,
  Scale,
  Database,
  GitCompare,
  Sparkles,
  CheckCircle2,
  Server,
  Layers,
  Cpu,
} from 'lucide-react';
import { FadeInView, StaggerGrid, StaggerItem } from '../../components/common/MotionPrimitives';
import { HeroProductPreview } from './HeroProductPreview';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Secure Intake & Hashing',
    badge: 'SHA-256 + Magic Bytes',
    detail:
      'Files are validated by signature, extension, and size limits, stored under randomized UUID keys, and fingerprinted with SHA-256.',
  },
  {
    step: '02',
    title: 'Extraction & Normalization',
    badge: 'Deterministic + Optional AI',
    detail:
      'Parsers extract phones, UPI VPAs, UTR numbers, URLs, and amounts, canonicalizing formats while preserving raw values.',
  },
  {
    step: '03',
    title: 'Correlation & Human Review',
    badge: 'No Silent Auto-Merge',
    detail:
      'Exact duplicates link cleanly while masked or partial matches stay flagged as candidate duplicates for manual confirmation.',
  },
  {
    step: '04',
    title: 'Timeline, Graph & PDF Dossier',
    badge: 'Traceable Export',
    detail:
      'Inspect explicit vs. unknown chronology, verify edge grounds in NetworkX graphs, and export structured ReportLab PDF reports.',
  },
];

const ARCH_LAYERS = [
  {
    layer: '01 · Client Workspace',
    title: 'React 18 + TypeScript SPA',
    icon: Layers,
    accent: 'text-accent-bright border-accent-border bg-accent-subtle',
    items: ['@xyflow/react Graph', 'Recharts Analytics', 'Tailwind + Theme Tokens', 'Supabase Auth PKCE'],
  },
  {
    layer: '02 · Security & API Gateway',
    title: 'FastAPI Application Layer',
    icon: Server,
    accent: 'text-violet-neon border-violet-border bg-violet-subtle',
    items: ['JWKS / HS256 JWT Auth', 'Case Ownership Guards', 'Rate Limiter', 'Upload Signature Checks'],
  },
  {
    layer: '03 · Core Intelligence',
    title: 'Deterministic & Graph Engine',
    icon: Cpu,
    accent: 'text-teal border-teal-border bg-teal-subtle',
    items: ['Regex + Normalizers', 'PyMuPDF & OCR', 'NetworkX Correlation', 'ReportLab PDF Builder'],
  },
  {
    layer: '04 · Persistence & Opt-In AI',
    title: 'Supabase RLS + Optional Gemini',
    icon: Database,
    accent: 'text-status-verified border-status-verified-border bg-status-verified-bg',
    items: ['PostgreSQL RLS', 'Private Storage Bucket', 'Audit Trail Logs', 'Google GenAI (Off by Default)'],
  },
];

export const LandingPage: React.FC = () => {
  return (
    <div className="relative bg-canvas text-ink">
      {/* 1. HERO SECTION — Orca-inspired Midnight Neon + Vercel Discipline */}
      <section className="relative overflow-hidden border-b border-border bg-void pt-14 pb-20 sm:pt-20 sm:pb-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-grid-tech opacity-80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 h-[440px] w-[780px] -translate-x-1/2 rounded-full glow-orb-blue blur-[130px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-40 right-[8%] h-[360px] w-[440px] rounded-full glow-orb-violet blur-[120px]"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeInView yOffset={14} className="mx-auto max-w-4xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-border bg-accent-subtle px-3.5 py-1.5 text-[13px] font-medium text-accent-bright backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4 shrink-0 text-teal" />
              <span>AI-Powered Cyber Fraud Evidence Intelligence &amp; Investigation Support</span>
            </div>

            <h1 className="mt-6 font-display text-hero font-bold tracking-tight text-ink">
              Connecting Digital Evidence,{' '}
              <span className="bg-gradient-to-r from-accent-bright via-violet-neon to-teal bg-clip-text text-transparent">
                Reconstructing the Truth.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-[17px] sm:text-[18.5px] leading-relaxed text-ink-secondary">
              Transform scattered cyber fraud records—chat exports, SMS logs, payment screenshots,
              bank CSVs, and phishing URLs—into a traceable, SHA-256 verified investigation
              workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-6 text-[15px] font-semibold text-white border border-indigo-300/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_28px_-6px_rgba(99,102,241,0.65)] transition-all duration-200 hover:-translate-y-[1px] hover:brightness-110"
              >
                <span>Open Investigation Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex h-11 items-center rounded-xl border border-border-strong bg-surface-elevated px-6 text-[15px] font-medium text-ink shadow-xs transition-all duration-200 hover:-translate-y-[1px] hover:border-accent-border hover:bg-surface-subtle"
              >
                Sign In to Existing Account
              </Link>
            </div>

            <div className="mx-auto mt-6 inline-flex max-w-2xl items-start gap-2.5 rounded-xl border border-border bg-surface-subtle px-4 py-2.5 text-left text-[13px] leading-relaxed text-ink-muted">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
              <span>
                Investigation-support platform only. SakshyaSetu does not automatically determine
                legal guilt, prove fraud, or replace law enforcement or certified forensic
                examiners.
              </span>
            </div>
          </FadeInView>

          <FadeInView delay={0.12} yOffset={20} className="mt-12 sm:mt-14">
            <HeroProductPreview />
          </FadeInView>
        </div>
      </section>

      {/* 2. CAPABILITIES — Asymmetric Neon Bento Grid */}
      <section id="capabilities" className="relative overflow-hidden py-20 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/3 left-[-8%] h-[380px] w-[380px] rounded-full glow-orb-cyan opacity-60 blur-[120px]"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeInView className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-border bg-violet-subtle px-3 py-1 font-mono text-[12px] font-semibold uppercase tracking-wider text-violet-neon">
              Capabilities
            </span>
            <h2 className="mt-3.5 font-display text-section font-bold tracking-tight text-ink">
              Engineered for evidence traceability, not opaque guesswork
            </h2>
            <p className="mt-3 text-body text-ink-secondary">
              Every extracted phone number, UPI ID, transaction reference, and timeline entry links
              directly back to its originating file, line or row number, and exact text excerpt.
            </p>
          </FadeInView>

          <StaggerGrid className="mt-12 grid gap-6 lg:grid-cols-12">
            {/* Bento Card 1: Extraction + Snippet Visual Preview */}
            <StaggerItem className="lg:col-span-7">
              <div className="group h-full rounded-2xl border border-border bg-surface p-7 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-border bg-accent-subtle text-accent-bright">
                    <FileSearch className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-border bg-surface-subtle px-3 py-1 font-mono text-[12px] text-ink-muted">
                    Structured Extraction
                  </span>
                </div>
                <h3 className="mt-5 font-display text-card-title font-semibold text-ink">
                  Source-Grounded Entity Extraction &amp; Validation
                </h3>
                <p className="mt-2.5 text-body text-ink-secondary">
                  Parses WhatsApp exports, SMS logs, emails, CSV bank statements, PDFs, and
                  screenshots. Every match runs through deterministic format validators before
                  storage.
                </p>

                <div className="mt-6 rounded-xl border border-border bg-void p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="font-mono font-semibold text-teal">
                      UPI_ID · merchant.verify@okicici
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-status-verified-border bg-status-verified-bg px-2.5 py-0.5 text-[12px] font-medium text-status-verified">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      valid_format
                    </span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface-subtle px-3 py-2 font-mono text-[12.5px] text-ink-secondary">
                    [Line 1] &ldquo;...send verification to merchant.verify@okicici...&rdquo;
                  </div>
                </div>
              </div>
            </StaggerItem>

            {/* Bento Card 2: Relationship Graph Visual Preview */}
            <StaggerItem className="lg:col-span-5">
              <div className="group flex h-full flex-col justify-between rounded-2xl border border-border bg-surface p-7 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-border bg-teal-subtle text-teal">
                      <Share2 className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-border bg-surface-subtle px-3 py-1 font-mono text-[12px] text-ink-muted">
                      NetworkX + React Flow
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-card-title font-semibold text-ink">
                    Explainable Relationship Graph
                  </h3>
                  <p className="mt-2.5 text-body text-ink-secondary">
                    Relationships are constructed strictly from segment co-occurrence or explicit
                    extraction links—never merely because items share a case.
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-border bg-void p-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[12px]">
                    <span className="rounded-lg border border-accent-border bg-accent-subtle px-2.5 py-1 text-accent-bright">
                      +91 90000 11111
                    </span>
                    <span className="h-px flex-1 bg-gradient-to-r from-accent-bright to-teal" />
                    <span className="rounded-lg border border-teal-border bg-teal-subtle px-2.5 py-1 text-teal">
                      pay@okicici
                    </span>
                  </div>
                  <p className="mt-2.5 text-center font-mono text-[11.5px] text-ink-muted">
                    Basis: MENTIONS_PAYMENT_TARGET · Line 1
                  </p>
                </div>
              </div>
            </StaggerItem>

            {/* Bento Card 3: Timeline */}
            <StaggerItem className="lg:col-span-4">
              <div className="h-full rounded-2xl border border-border bg-surface p-6 sm:p-7 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover flex flex-col justify-between">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-border bg-accent-subtle text-accent-bright">
                    <Clock className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-card-title font-semibold text-ink">
                    Timeline Reconstruction
                  </h3>
                  <p className="mt-2.5 text-[15.5px] leading-relaxed text-ink-secondary">
                    Separates explicit, contextual, and unknown timestamps cleanly—never inventing
                    missing dates.
                  </p>
                </div>
                <div className="mt-5 space-y-2 border-l-2 border-accent-border pl-3.5 font-mono text-[12px]">
                  <div className="flex items-center justify-between text-ink">
                    <span>10:15 UTC</span>
                    <span className="text-status-verified">EXPLICIT</span>
                  </div>
                  <div className="flex items-center justify-between text-ink-muted">
                    <span>10:21 UTC</span>
                    <span className="text-status-info">CONTEXTUAL</span>
                  </div>
                  <div className="flex items-center justify-between text-status-warning">
                    <span>No Date</span>
                    <span>UNKNOWN</span>
                  </div>
                </div>
              </div>
            </StaggerItem>

            {/* Bento Card 4: SHA-256 Integrity */}
            <StaggerItem className="lg:col-span-4">
              <div className="h-full rounded-2xl border border-border bg-surface p-6 sm:p-7 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover flex flex-col justify-between">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-status-verified-border bg-status-verified-bg text-status-verified">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-card-title font-semibold text-ink">
                    SHA-256 Post-Intake Integrity
                  </h3>
                  <p className="mt-2.5 text-[15.5px] leading-relaxed text-ink-secondary">
                    Records cryptographic digests at upload and re-verifies stored bytes on demand.
                  </p>
                </div>
                <div className="mt-5 rounded-xl border border-border bg-void p-3 font-mono text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">DIGEST CHECK</span>
                    <span className="text-status-verified font-semibold">MATCHED</span>
                  </div>
                  <p className="mt-1 truncate text-ink-secondary">
                    sha256:9f86d081884c7d659a2feaa0...
                  </p>
                </div>
              </div>
            </StaggerItem>

            {/* Bento Card 5: Candidate Resolution */}
            <StaggerItem className="lg:col-span-4">
              <div className="h-full rounded-2xl border border-border bg-surface p-6 sm:p-7 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover flex flex-col justify-between">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-status-warning-border bg-status-warning-bg text-status-warning">
                    <GitCompare className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-card-title font-semibold text-ink">
                    Candidate Entity Resolution
                  </h3>
                  <p className="mt-2.5 text-[15.5px] leading-relaxed text-ink-secondary">
                    Flags uncertain overlaps like masked accounts for explicit human decision rather
                    than silent merging.
                  </p>
                </div>
                <div className="mt-5 rounded-xl border border-status-warning-border bg-status-warning-bg p-3 font-mono text-[12px] text-status-warning">
                  <div className="flex items-center justify-between">
                    <span>XXXX1234</span>
                    <span>↔</span>
                    <span>998877661234</span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-90">Needs investigator review</p>
                </div>
              </div>
            </StaggerItem>

            {/* Bento Card 6: Wide PDF Dossier Banner */}
            <StaggerItem className="lg:col-span-12">
              <div className="neon-frame rounded-2xl shadow-card transition-all duration-200 hover:shadow-card-hover">
                <div className="flex flex-col justify-between gap-6 rounded-[15px] bg-surface p-7 lg:flex-row lg:items-center">
                  <div className="max-w-3xl">
                    <div className="inline-flex items-center gap-2 font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
                      <FileText className="h-4 w-4" />
                      <span>Structured PDF Investigation Reports</span>
                    </div>
                    <h3 className="mt-2 font-display text-card-title font-semibold text-ink">
                      Printable ReportLab Dossiers with Clear Verification Boundaries
                    </h3>
                    <p className="mt-2 text-body text-ink-secondary">
                      Export comprehensive case reports containing evidence inventory, normalized
                      entities, chronological precision, relationship supporting bases, SHA-256
                      hashes, missing data notices, and human-verified vs. AI-suggested labels.
                    </p>
                  </div>
                  <Link
                    to="/register"
                    className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-accent-border bg-accent-subtle px-5 text-[14.5px] font-semibold text-ink transition-all hover:-translate-y-[1px] hover:border-border-glow"
                  >
                    <span>Explore Workspace</span>
                    <ArrowRight className="h-4 w-4 text-teal" />
                  </Link>
                </div>
              </div>
            </StaggerItem>
          </StaggerGrid>
        </div>
      </section>

      {/* 3. CONNECTED 4-STAGE PROCESSING PIPELINE */}
      <section id="workflow" className="relative border-y border-border bg-void py-20 sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-dot-tech opacity-65"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeInView className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-border bg-teal-subtle px-3 py-1 font-mono text-[12px] font-semibold uppercase tracking-wider text-teal">
              Pipeline
            </span>
            <h2 className="mt-3.5 font-display text-section font-bold tracking-tight text-ink">
              Four-stage connected evidence workflow
            </h2>
            <p className="mt-3 text-body text-ink-secondary">
              Deterministic rules run locally by default; optional Gemini extraction executes strictly
              under explicit per-case opt-in policy.
            </p>
          </FadeInView>

          <div className="relative mt-14">
            {/* Animated luminous pipeline connector bar on desktop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-9 left-8 right-8 hidden h-[2px] overflow-hidden rounded-full bg-border lg:block"
            >
              <div className="h-full w-full bg-gradient-to-r from-blue-500 via-violet-500 to-cyan-400 animate-pulse-beam" />
            </div>

            <StaggerGrid className="relative grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((stage) => (
                <StaggerItem key={stage.step}>
                  <div className="group h-full rounded-2xl border border-border bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-accent-border bg-void font-mono text-[13.5px] font-bold text-teal shadow-xs">
                        {stage.step}
                      </span>
                      <span className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                        {stage.badge}
                      </span>
                    </div>
                    <h3 className="mt-5 font-display text-[19px] font-semibold text-ink">
                      {stage.title}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-ink-secondary">
                      {stage.detail}
                    </p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </div>
      </section>

      {/* 4. PRIVACY, SECURITY & FORENSIC BOUNDARIES */}
      <section id="privacy" className="relative overflow-hidden py-20 sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-6%] top-1/4 h-[360px] w-[420px] rounded-full glow-orb-violet opacity-65 blur-[120px]"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeInView className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-status-verified-border bg-status-verified-bg px-3 py-1 font-mono text-[12px] font-semibold uppercase tracking-wider text-status-verified">
              Security &amp; Methodology
            </span>
            <h2 className="mt-3.5 font-display text-section font-bold tracking-tight text-ink">
              Privacy by isolation. Integrity without exaggeration.
            </h2>
          </FadeInView>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <FadeInView delay={0.05}>
              <div className="h-full rounded-2xl border border-border bg-surface p-7 sm:p-8 shadow-card transition-all duration-200 hover:border-status-verified-border hover:shadow-card-hover">
                <div className="inline-flex items-center gap-2 rounded-full border border-status-verified-border bg-status-verified-bg px-3 py-1 text-[12.5px] font-semibold uppercase tracking-wider text-status-verified">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Privacy &amp; Access Control</span>
                </div>
                <h3 className="mt-4 font-display text-[22px] font-semibold text-ink">
                  Private storage and row-level ownership enforcement
                </h3>
                <ul className="mt-5 space-y-3.5 text-[15.5px] leading-relaxed text-ink-secondary">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-1 h-4.5 w-4.5 shrink-0 text-status-verified" />
                    <span>
                      Evidence files reside in private, non-public storage under randomized UUID
                      object keys—never exposed via public URLs.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-1 h-4.5 w-4.5 shrink-0 text-status-verified" />
                    <span>
                      Bearer JWT verification on FastAPI paired with PostgreSQL Row Level Security
                      (RLS) scopes every record strictly to its owner.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-1 h-4.5 w-4.5 shrink-0 text-status-verified" />
                    <span>
                      Audit and server logs record operational metadata only and automatically redact
                      credentials, tokens, and raw evidence excerpts.
                    </span>
                  </li>
                </ul>
              </div>
            </FadeInView>

            <FadeInView delay={0.12}>
              <div className="h-full rounded-2xl border border-border bg-surface p-7 sm:p-8 shadow-card transition-all duration-200 hover:border-border-glow hover:shadow-card-hover">
                <div className="inline-flex items-center gap-2 rounded-full border border-accent-border bg-accent-subtle px-3 py-1 text-[12.5px] font-semibold uppercase tracking-wider text-accent-bright">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span>Scientific &amp; Forensic Honesty</span>
                </div>
                <h3 className="mt-4 font-display text-[22px] font-semibold text-ink">
                  Clear boundaries on automation and integrity verification
                </h3>
                <ul className="mt-5 space-y-3.5 text-[15.5px] leading-relaxed text-ink-secondary">
                  <li className="flex items-start gap-3">
                    <Sparkles className="mt-1 h-4.5 w-4.5 shrink-0 text-accent-bright" />
                    <span>
                      SHA-256 verifies whether stored file bytes differ from their recorded intake
                      hash. It does not prove pre-intake authenticity or truthfulness of claims.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Sparkles className="mt-1 h-4.5 w-4.5 shrink-0 text-accent-bright" />
                    <span>
                      Missing timestamps remain marked as unknown rather than synthesized from upload
                      time or AI guesses.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Sparkles className="mt-1 h-4.5 w-4.5 shrink-0 text-accent-bright" />
                    <span>
                      Extraction provenance separates deterministic regex validation from
                      uncalibrated AI labels and human verification states.
                    </span>
                  </li>
                </ul>
              </div>
            </FadeInView>
          </div>
        </div>
      </section>

      {/* 5. LAYERED TECHNICAL ARCHITECTURE DIAGRAM */}
      <section id="architecture" className="border-t border-border bg-void py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeInView className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-border bg-accent-subtle px-3 py-1 font-mono text-[12px] font-semibold uppercase tracking-wider text-accent-bright">
              Architecture
            </span>
            <h2 className="mt-3.5 font-display text-section font-bold tracking-tight text-ink">
              Layered, verifiable system architecture
            </h2>
            <p className="mt-3 text-body text-ink-secondary">
              Built with open-standard engineering components. Google Gemini integration operates
              strictly behind an explicit opt-in case gate (`ai_processing_enabled = false` by
              default).
            </p>
          </FadeInView>

          <StaggerGrid className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {ARCH_LAYERS.map((layer) => (
              <StaggerItem key={layer.layer}>
                <div className="h-full rounded-2xl border border-border bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11.5px] font-semibold text-ink-muted">
                      {layer.layer}
                    </span>
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${layer.accent}`}
                    >
                      <layer.icon className="h-4.5 w-4.5" />
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-[18px] font-semibold text-ink">
                    {layer.title}
                  </h3>
                  <ul className="mt-4 space-y-2 border-t border-border pt-3.5">
                    {layer.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2 font-mono text-[12.5px] text-ink-secondary"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>

          {/* Neon Final CTA Card */}
          <FadeInView delay={0.08} className="mt-14">
            <div className="neon-frame rounded-2xl shadow-elevated">
              <div className="relative overflow-hidden rounded-[15px] bg-surface px-7 py-10 sm:px-10">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full glow-orb-blue blur-3xl"
                />
                <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                  <div className="max-w-2xl">
                    <h3 className="font-display text-section font-bold text-ink">
                      Organize cyber fraud evidence with clarity and provenance.
                    </h3>
                    <p className="mt-2.5 text-body text-ink-secondary">
                      Launch a private investigation workspace, upload multi-source records, and
                      verify every indicator before generating reports.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Link
                      to="/register"
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-6 text-[14.5px] font-semibold text-white shadow-[0_0_24px_-6px_rgba(99,102,241,0.6)] transition-all hover:-translate-y-[1px] hover:brightness-110"
                    >
                      <span>Create Investigator Account</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex h-11 items-center rounded-xl border border-border-strong bg-surface-elevated px-5 text-[14.5px] font-medium text-ink transition-colors hover:bg-surface-subtle"
                    >
                      Sign In
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </FadeInView>
        </div>
      </section>

      {/* 6. UNIFIED FOOTER */}
      <footer className="border-t border-border bg-canvas py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-[15.5px] font-semibold text-ink">
              SakshyaSetu — Cyber Fraud Evidence Intelligence &amp; Investigation Support
            </p>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              Connecting Digital Evidence, Reconstructing the Truth.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-[14px] font-medium text-ink-muted">
            <a href="#capabilities" className="transition-colors hover:text-ink">
              Capabilities
            </a>
            <a href="#workflow" className="transition-colors hover:text-ink">
              Workflow
            </a>
            <a href="#privacy" className="transition-colors hover:text-ink">
              Privacy
            </a>
            <a href="#architecture" className="transition-colors hover:text-ink">
              Architecture
            </a>
            <Link to="/login" className="font-semibold text-accent-bright hover:underline">
              Workspace Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
