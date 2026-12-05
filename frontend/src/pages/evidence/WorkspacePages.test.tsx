import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MotionConfig } from 'framer-motion';
import { ToastProvider } from '../../components/common/ToastContext';
import { AuthContext } from '../../hooks/useAuth';
import { AppLayout } from '../../components/layout/AppLayout';
import { IntegrityPage } from './IntegrityPage';
import { TimelinePage } from '../timeline/TimelinePage';
import { DashboardPage } from '../dashboard/DashboardPage';
import { CasesListPage } from '../cases/CasesListPage';
import { ReportsPage } from '../reports/ReportsPage';
import { GraphPage } from './GraphPage';
import { sakshyaApi } from '../../services/sakshyaApi';

vi.mock('../../services/sakshyaApi', () => ({
  sakshyaApi: {
    getDashboardSummary: vi.fn(),
    listCases: vi.fn(),
    getCase: vi.fn(),
    getGraph: vi.fn(),
    listReports: vi.fn(),
    generateReport: vi.fn(),
    listIntegrity: vi.fn(),
    listCaseAudit: vi.fn(),
    listTimeline: vi.fn(),
    verifyEvidenceIntegrity: vi.fn(),
    updateTimelineEvent: vi.fn(),
  },
}));

const mockAuthValue = {
  user: { id: 'user-1', email: 'investigator@example.org' } as never,
  session: null,
  loading: false,
  isConfigured: true,
  signOut: vi.fn(),
};

describe('Workspace pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders SHA-256 scope explanation and integrity records', async () => {
    vi.mocked(sakshyaApi.listIntegrity).mockResolvedValue([
      {
        evidence_id: 'ev-1',
        original_filename: 'whatsapp_chat.txt',
        mime_type: 'text/plain',
        byte_size: 1024,
        recorded_sha256: 'a'.repeat(64),
        uploaded_at: '2026-03-14T10:15:00Z',
        latest_verification: {
          id: 'ver-1',
          verified_sha256: 'a'.repeat(64),
          verification_status: 'matched',
          checked_at: '2026-03-14T10:16:00Z',
          notes: 'Matched',
        },
      },
    ]);
    vi.mocked(sakshyaApi.listCaseAudit).mockResolvedValue([]);

    render(
      <MotionConfig reducedMotion="always">
        <ToastProvider>
          <MemoryRouter initialEntries={['/app/cases/case-1/integrity']}>
            <Routes>
              <Route path="/app/cases/:caseId/integrity" element={<IntegrityPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </MotionConfig>
    );

    await waitFor(() => {
      expect(screen.getByText('whatsapp_chat.txt')).toBeInTheDocument();
    });
    expect(screen.getByText(/Scope of SHA-256 Integrity Verification/i)).toBeInTheDocument();
    expect(screen.getByText('matched')).toBeInTheDocument();
  });

  it('separates explicit and unknown timestamp timeline records clearly', async () => {
    vi.mocked(sakshyaApi.listTimeline).mockResolvedValue([
      {
        id: 'tl-1',
        case_id: 'case-1',
        evidence_id: 'ev-1',
        evidence_filename: 'chat.txt',
        event_type: 'message',
        title: 'Payment prompt received',
        description: 'Send to test@exampleupi',
        event_timestamp: '2026-03-14T10:15:00Z',
        raw_timestamp_text: '14/03/2026 10:15',
        timestamp_precision: 'explicit',
        timestamp_source: 'chat_export_header',
        timezone_note: null,
        has_ambiguity: false,
        ambiguity_note: null,
        source_reference: 'Line 1',
        confidence_basis: 'deterministic',
        verification_status: 'pending',
        sort_order: 0,
      },
      {
        id: 'tl-2',
        case_id: 'case-1',
        evidence_id: 'ev-2',
        evidence_filename: 'note.txt',
        event_type: 'other',
        title: 'Undated slip note',
        description: 'No date present',
        event_timestamp: null,
        raw_timestamp_text: null,
        timestamp_precision: 'unknown',
        timestamp_source: 'missing',
        timezone_note: null,
        has_ambiguity: false,
        ambiguity_note: null,
        source_reference: 'Line 1',
        confidence_basis: 'deterministic',
        verification_status: 'pending',
        sort_order: 1,
      },
    ]);

    render(
      <MotionConfig reducedMotion="always">
        <ToastProvider>
          <MemoryRouter initialEntries={['/app/cases/case-1/timeline']}>
            <Routes>
              <Route path="/app/cases/:caseId/timeline" element={<TimelinePage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </MotionConfig>
    );

    await waitFor(() => {
      expect(screen.getByText('Payment prompt received')).toBeInTheDocument();
    });
    expect(screen.getByText(/Undated Evidence Records \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText('Undated slip note')).toBeInTheDocument();
  });

  it('renders dashboard metrics, empty state, and cases workspace navigation shell', async () => {
    vi.mocked(sakshyaApi.getDashboardSummary).mockResolvedValue({
      total_cases: 0,
      open_cases: 0,
      total_evidence: 0,
      processed_evidence: 0,
      partial_or_failed_evidence: 0,
      total_entities: 0,
      pending_verifications: 0,
      verified_entities: 0,
      processing_breakdown: [],
      recent_cases: [],
      recent_activity: [],
    });

    render(
      <MotionConfig reducedMotion="always">
        <AuthContext.Provider value={mockAuthValue}>
          <ToastProvider>
            <MemoryRouter initialEntries={['/app']}>
              <Routes>
                <Route path="/app" element={<AppLayout />}>
                  <Route index element={<DashboardPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </AuthContext.Provider>
      </MotionConfig>
    );

    await waitFor(() => {
      expect(screen.getByText(/Investigation Dashboard/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/No investigation cases yet/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Breadcrumb/i)).toHaveTextContent('Dashboard');
  });

  it('renders cases table and report archive view cleanly', async () => {
    vi.mocked(sakshyaApi.listCases).mockResolvedValue([
      {
        id: 'case-1',
        case_number: 'SS-2026-AB12CD',
        title: 'Synthetic Refund Phishing Case',
        incident_type: 'phishing',
        description: 'Demo description',
        status: 'open',
        retention_policy: 'standard_90d',
        ai_processing_enabled: false,
        evidence_count: 2,
        entity_count: 6,
        created_at: '2026-03-14T10:00:00Z',
        updated_at: '2026-03-14T10:15:00Z',
      },
    ]);
    vi.mocked(sakshyaApi.getCase).mockResolvedValue({
      id: 'case-1',
      case_number: 'SS-2026-AB12CD',
      title: 'Synthetic Refund Phishing Case',
      incident_type: 'phishing',
      description: 'Demo description',
      status: 'open',
      retention_policy: 'standard_90d',
      ai_processing_enabled: false,
      created_at: '2026-03-14T10:00:00Z',
      updated_at: '2026-03-14T10:15:00Z',
    });
    vi.mocked(sakshyaApi.listReports).mockResolvedValue([]);

    render(
      <MotionConfig reducedMotion="always">
        <ToastProvider>
          <MemoryRouter initialEntries={['/app/cases']}>
            <Routes>
              <Route path="/app/cases" element={<CasesListPage />} />
              <Route path="/app/cases/:caseId/reports" element={<ReportsPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </MotionConfig>
    );

    await waitFor(() => {
      expect(screen.getByText('SS-2026-AB12CD')).toBeInTheDocument();
    });
    expect(screen.getByText('Synthetic Refund Phishing Case')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /New Case/i }));
    expect(await screen.findByText(/Create Investigation Case/i)).toBeInTheDocument();
  });

  it('renders graph summary and provenance inspector prompt', async () => {
    vi.mocked(sakshyaApi.getGraph).mockResolvedValue({
      nodes: [
        {
          id: 'ev-1',
          node_type: 'evidence_file',
          label: 'chat.txt',
        },
        {
          id: 'phone:+919000011111',
          node_type: 'phone',
          label: '+919000011111',
        },
      ],
      edges: [
        {
          id: 'edge-1',
          source: 'ev-1',
          target: 'phone:+919000011111',
          relationship_type: 'EXTRACTED_FROM',
          evidence_id: 'ev-1',
          evidence_filename: 'chat.txt',
          source_reference: 'Line 1',
          supporting_basis: 'Extracted from chat.txt Line 1',
          confidence_basis: 'rule:indian_e164_mobile',
          verification_status: 'pending',
        },
      ],
      summary: {
        node_count: 2,
        edge_count: 1,
        connected_components: 1,
        evidence_file_count: 1,
      },
    });

    render(
      <MotionConfig reducedMotion="always">
        <MemoryRouter initialEntries={['/app/cases/case-1/graph']}>
          <Routes>
            <Route path="/app/cases/:caseId/graph" element={<GraphPage />} />
          </Routes>
        </MemoryRouter>
      </MotionConfig>
    );

    await waitFor(() => {
      expect(screen.getByText(/Evidence Relationship Graph/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/2 nodes/i)).toBeInTheDocument();
    expect(screen.getByText(/1 edges/i)).toBeInTheDocument();
    expect(screen.getByText(/Provenance Inspector/i)).toBeInTheDocument();
  });
});
