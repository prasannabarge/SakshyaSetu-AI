export type IncidentType =
  | 'upi_fraud'
  | 'phishing'
  | 'impersonation'
  | 'investment_scam'
  | 'job_scam'
  | 'bank_fraud'
  | 'other';

export type CaseStatus = 'open' | 'in_review' | 'archived' | 'closed';

export type RetentionPolicy = 'standard_90d' | 'extended_365d' | 'manual_delete';

export type EvidenceCategory =
  | 'whatsapp_chat'
  | 'sms'
  | 'email'
  | 'screenshot'
  | 'payment_receipt'
  | 'bank_statement'
  | 'pdf_document'
  | 'structured_csv'
  | 'other';

export type ProcessingStatus = 'uploaded' | 'processing' | 'completed' | 'partial' | 'failed';
export type OcrStatus = 'not_applicable' | 'completed' | 'unavailable' | 'failed';

export type EntityType =
  | 'phone'
  | 'upi_id'
  | 'transaction_id'
  | 'amount'
  | 'url'
  | 'email'
  | 'person_name'
  | 'bank_account'
  | 'ifsc'
  | 'date_ref'
  | 'message_ref';

export type ExtractionMethod = 'deterministic_rule' | 'ocr_rule' | 'gemini_ai' | 'hybrid_verified';
export type ValidationStatus = 'valid_format' | 'unverified_format' | 'ambiguous';
export type VerificationStatus = 'pending' | 'verified' | 'needs_review' | 'rejected';
export type ResolutionStatus =
  | 'standalone'
  | 'resolved_primary'
  | 'resolved_duplicate'
  | 'candidate_duplicate';

export type TimestampPrecision = 'explicit' | 'contextual' | 'unknown';

export interface CaseRecord {
  id: string;
  case_number: string;
  title: string;
  incident_type: IncidentType;
  description: string | null;
  status: CaseStatus;
  retention_policy: RetentionPolicy;
  ai_processing_enabled: boolean;
  evidence_count?: number;
  entity_count?: number;
  created_at: string;
  updated_at: string;
}

export interface EvidenceFile {
  id: string;
  case_id: string;
  original_filename: string;
  file_extension: string;
  mime_type: string;
  byte_size: number;
  sha256_hash: string;
  evidence_category: EvidenceCategory;
  processing_status: ProcessingStatus;
  ocr_status: OcrStatus;
  extracted_text?: string | null;
  page_count: number | null;
  metadata_json: Record<string, unknown>;
  uploaded_at: string;
  processed_at: string | null;
}

export interface ExtractedEntity {
  id: string;
  case_id: string;
  evidence_id: string;
  evidence_filename?: string;
  entity_type: EntityType;
  raw_value: string;
  normalized_value: string;
  display_label: string;
  source_reference: string;
  source_snippet: string;
  extraction_method: ExtractionMethod;
  validation_status: ValidationStatus;
  confidence_basis: string;
  model_confidence_label: 'high' | 'medium' | 'low' | 'not_applicable';
  human_verification_status: VerificationStatus;
  resolution_group_id: string | null;
  resolution_status: ResolutionStatus;
  resolution_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineEvent {
  id: string;
  case_id: string;
  evidence_id: string;
  evidence_filename?: string;
  event_type: 'message' | 'transaction' | 'call_or_contact' | 'document_event' | 'intake' | 'other';
  title: string;
  description: string;
  event_timestamp: string | null;
  raw_timestamp_text: string | null;
  timestamp_precision: TimestampPrecision;
  timestamp_source: string;
  timezone_note: string | null;
  has_ambiguity: boolean;
  ambiguity_note: string | null;
  source_reference: string;
  confidence_basis: string;
  verification_status: VerificationStatus;
  sort_order: number;
}

export interface GraphNodePayload {
  id: string;
  node_type: string;
  label: string;
  subtitle?: string;
  verification_status?: VerificationStatus;
  evidence_id?: string;
  metadata?: Record<string, unknown>;
}

export interface GraphEdgePayload {
  id: string;
  source: string;
  target: string;
  relationship_type: string;
  evidence_id: string;
  evidence_filename?: string;
  source_reference: string;
  supporting_basis: string;
  confidence_basis: string;
  verification_status: VerificationStatus;
}

export interface CaseGraphResponse {
  nodes: GraphNodePayload[];
  edges: GraphEdgePayload[];
  summary: {
    node_count: number;
    edge_count: number;
    connected_components: number;
    evidence_file_count: number;
  };
}

export interface IntegrityItem {
  evidence_id: string;
  original_filename: string;
  mime_type: string;
  byte_size: number;
  recorded_sha256: string;
  uploaded_at: string;
  latest_verification?: {
    id: string;
    verified_sha256: string;
    verification_status: 'matched' | 'mismatch' | 'storage_missing';
    checked_at: string;
    notes: string | null;
  } | null;
}

export interface AuditEvent {
  id: string;
  case_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string;
  details_json: Record<string, unknown>;
  created_at: string;
}

export interface GeneratedReport {
  id: string;
  case_id: string;
  report_title: string;
  sha256_hash: string;
  byte_size: number;
  summary_json: Record<string, unknown>;
  created_at: string;
}

export interface DashboardSummary {
  total_cases: number;
  open_cases: number;
  total_evidence: number;
  processed_evidence: number;
  partial_or_failed_evidence: number;
  total_entities: number;
  pending_verifications: number;
  verified_entities: number;
  processing_breakdown: Array<{ status: string; count: number }>;
  recent_cases: CaseRecord[];
  recent_activity: AuditEvent[];
}
