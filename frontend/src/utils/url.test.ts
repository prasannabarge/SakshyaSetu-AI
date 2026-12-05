import { describe, it, expect } from 'vitest';
import {
  normalizeApiBaseUrl,
  normalizeOriginHeader,
  normalizeRootOrigin,
  sanitizeObjectKey,
  sanitizeStorageBucket,
} from './url';

describe('Defensive URL and storage normalization', () => {
  it('extracts strict root origin from messy URLs', () => {
    expect(normalizeRootOrigin('  https://demo.supabase.co/rest/v1/  ')).toBe(
      'https://demo.supabase.co'
    );
    expect(normalizeApiBaseUrl('http://localhost:8000/storage/v1/')).toBe(
      'http://localhost:8000/api/v1'
    );
  });

  it('strips trailing slashes from CORS origins', () => {
    expect(normalizeOriginHeader('https://app.example.com///')).toBe('https://app.example.com');
  });

  it('sanitizes storage bucket names and object keys', () => {
    expect(sanitizeStorageBucket(' /evidence-files/ ')).toBe('evidence-files');
    expect(sanitizeObjectKey('///user-1/case-2/file.pdf')).toBe('user-1/case-2/file.pdf');
  });
});
