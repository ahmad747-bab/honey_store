export function normalizeRegistrationPhone(value: string): string | null {
  const compact = value.trim().replace(/[\s()-]/g, '');
  if (/^09\d{8}$/.test(compact)) return `+963${compact.slice(1)}`;
  if (/^(?:\+|00)?9639\d{8}$/.test(compact)) {
    if (compact.startsWith('+')) return compact;
    if (compact.startsWith('00')) return `+${compact.slice(2)}`;
    return `+${compact}`;
  }
  return null;
}
