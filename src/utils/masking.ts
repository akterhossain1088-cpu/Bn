/**
 * Privacy helper to prevent unauthorized exposure of email addresses in UI
 */
export function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return 'সংরক্ষিত (Private)';
  const [localPart, domain] = email.split('@');
  if (localPart.length <= 2) {
    return `${localPart[0] || '*'}***@${domain}`;
  }
  return `${localPart.slice(0, 2)}***@${domain}`;
}
