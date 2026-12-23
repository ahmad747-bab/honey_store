/** Screen for notifications about the hive and the cabinet; null for the others. */
export function perkScreen(type: string): '/hive' | '/cabinet' | null {
  if (type === 'hive_ready') return '/hive';
  return type === 'jar_low' ? '/cabinet' : null;
}
