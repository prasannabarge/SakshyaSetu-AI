import { apiClient } from './apiClient';
import type {
  AuditEvent,
  CaseGraphResponse,
  CaseRecord,
  DashboardSummary,
  EvidenceCategory,
  EvidenceFile,
  ExtractedEntity,
  GeneratedReport,
  IncidentType,
  IntegrityItem,
  RetentionPolicy,
  TimelineEvent,
  VerificationStatus,
} from '../types/domain';

export interface CreateCaseInput {
  title: string;
  incident_type: IncidentType;
  description?: string;
  retention_policy: RetentionPolicy;
  ai_processing_enabled: boolean;
}

export interface UpdateCaseInput {
  title?: string;
  incident_type?: IncidentType;
  description?: string;
  status?: CaseRecord['status'];
  retention_policy?: RetentionPolicy;
  ai_processing_enabled?: boolean;
}

export const sakshyaApi = {
  getDashboardSummary: async (): Promise<DashboardSummary> => {
    const { data } = await apiClient.get<DashboardSummary>('/dashboard/summary');
    return data;
  },

  listCases: async (params?: { status?: string; search?: string }): Promise<CaseRecord[]> => {
    const { data } = await apiClient.get<{ items: CaseRecord[] }>('/cases', { params });
    return data.items;
  },

  createCase: async (payload: CreateCaseInput): Promise<CaseRecord> => {
    const { data } = await apiClient.post<CaseRecord>('/cases', payload);
    return data;
  },

  getCase: async (caseId: string): Promise<CaseRecord> => {
    const { data } = await apiClient.get<CaseRecord>(`/cases/${caseId}`);
    return data;
  },

  updateCase: async (caseId: string, payload: UpdateCaseInput): Promise<CaseRecord> => {
    const { data } = await apiClient.patch<CaseRecord>(`/cases/${caseId}`, payload);
    return data;
  },

  deleteCase: async (caseId: string, confirmCaseNumber: string): Promise<void> => {
    await apiClient.delete(`/cases/${caseId}`, {
      data: { confirm_case_number: confirmCaseNumber },
    });
  },

  listCaseAudit: async (caseId: string): Promise<AuditEvent[]> => {
    const { data } = await apiClient.get<{ items: AuditEvent[] }>(`/cases/${caseId}/audit`);
    return data.items;
  },

  listEvidence: async (caseId: string): Promise<EvidenceFile[]> => {
    const { data } = await apiClient.get<{ items: EvidenceFile[] }>(`/cases/${caseId}/evidence`);
    return data.items;
  },

  uploadEvidence: async (
    caseId: string,
    file: File,
    evidenceCategory: EvidenceCategory,
    runAi: boolean,
    onProgress?: (percent: number) => void
  ): Promise<EvidenceFile> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('evidence_category', evidenceCategory);
    formData.append('run_ai', String(runAi));

    const { data } = await apiClient.post<EvidenceFile>(`/cases/${caseId}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data;
  },

  reprocessEvidence: async (
    caseId: string,
    evidenceId: string,
    useAi: boolean
  ): Promise<EvidenceFile> => {
    const { data } = await apiClient.post<EvidenceFile>(
      `/cases/${caseId}/evidence/${evidenceId}/reprocess`,
      { use_ai: useAi },
      { timeout: 120000 }
    );
    return data;
  },

  downloadEvidenceBlob: async (caseId: string, evidenceId: string): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(
      `/cases/${caseId}/evidence/${evidenceId}/download`,
      { responseType: 'blob' }
    );
    return data;
  },

  listEntities: async (
    caseId: string,
    params?: {
      entity_type?: string;
      verification_status?: string;
      evidence_id?: string;
      resolution_status?: string;
      search?: string;
    }
  ): Promise<ExtractedEntity[]> => {
    const { data } = await apiClient.get<{ items: ExtractedEntity[] }>(
      `/cases/${caseId}/entities`,
      { params }
    );
    return data.items;
  },

  updateEntity: async (
    caseId: string,
    entityId: string,
    payload: {
      human_verification_status?: VerificationStatus;
      resolution_status?: ExtractedEntity['resolution_status'];
      resolution_reason?: string;
    }
  ): Promise<ExtractedEntity> => {
    const { data } = await apiClient.patch<ExtractedEntity>(
      `/cases/${caseId}/entities/${entityId}`,
      payload
    );
    return data;
  },

  resolveEntities: async (
    caseId: string,
    payload: {
      primary_entity_id: string;
      duplicate_entity_ids: string[];
      action: 'merge' | 'keep_separate';
      reason: string;
    }
  ): Promise<void> => {
    await apiClient.post(`/cases/${caseId}/entities/resolve`, payload);
  },

  correlateCase: async (caseId: string): Promise<void> => {
    await apiClient.post(`/cases/${caseId}/correlate`);
  },

  listTimeline: async (
    caseId: string,
    params?: { precision?: string; event_type?: string }
  ): Promise<TimelineEvent[]> => {
    const { data } = await apiClient.get<{ items: TimelineEvent[] }>(
      `/cases/${caseId}/timeline`,
      { params }
    );
    return data.items;
  },

  updateTimelineEvent: async (
    caseId: string,
    eventId: string,
    verificationStatus: VerificationStatus
  ): Promise<TimelineEvent> => {
    const { data } = await apiClient.patch<TimelineEvent>(
      `/cases/${caseId}/timeline/${eventId}`,
      { verification_status: verificationStatus }
    );
    return data;
  },

  getGraph: async (caseId: string): Promise<CaseGraphResponse> => {
    const { data } = await apiClient.get<CaseGraphResponse>(`/cases/${caseId}/graph`);
    return data;
  },

  listIntegrity: async (caseId: string): Promise<IntegrityItem[]> => {
    const { data } = await apiClient.get<{ items: IntegrityItem[] }>(
      `/cases/${caseId}/integrity`
    );
    return data.items;
  },

  verifyEvidenceIntegrity: async (caseId: string, evidenceId: string): Promise<IntegrityItem> => {
    const { data } = await apiClient.post<IntegrityItem>(
      `/cases/${caseId}/integrity/${evidenceId}/verify`
    );
    return data;
  },

  listReports: async (caseId: string): Promise<GeneratedReport[]> => {
    const { data } = await apiClient.get<{ items: GeneratedReport[] }>(`/cases/${caseId}/reports`);
    return data.items;
  },

  generateReport: async (caseId: string, reportTitle?: string): Promise<GeneratedReport> => {
    const { data } = await apiClient.post<GeneratedReport>(
      `/cases/${caseId}/reports`,
      { report_title: reportTitle },
      { timeout: 60000 }
    );
    return data;
  },

  downloadReportBlob: async (caseId: string, reportId: string): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/cases/${caseId}/reports/${reportId}/download`, {
      responseType: 'blob',
    });
    return data;
  },
};
