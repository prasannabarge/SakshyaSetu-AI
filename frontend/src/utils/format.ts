import type { CaseStatus, EvidenceCategory, IncidentType, VerificationStatus } from '../types/domain';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Unknown timestamp';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  upi_fraud: 'UPI / Payment Fraud',
  phishing: 'Phishing / Malicious Link',
  impersonation: 'Identity Impersonation',
  investment_scam: 'Investment / Trading Scam',
  job_scam: 'Task / Employment Scam',
  bank_fraud: 'Banking / OTP Fraud',
  other: 'Other Cyber Fraud',
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  open: 'Open',
  in_review: 'In Review',
  archived: 'Archived',
  closed: 'Closed',
};

export const EVIDENCE_CATEGORY_LABELS: Record<EvidenceCategory, string> = {
  whatsapp_chat: 'WhatsApp Export',
  sms: 'SMS / Text Log',
  email: 'Email Record',
  screenshot: 'Screenshot',
  payment_receipt: 'Payment Receipt',
  bank_statement: 'Bank Statement',
  pdf_document: 'PDF Document',
  structured_csv: 'Structured CSV',
  other: 'Other Evidence',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  pending: 'Pending Review',
  verified: 'Verified',
  needs_review: 'Needs Review',
  rejected: 'Rejected',
};
