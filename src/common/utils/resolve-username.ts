export function resolveUsername(
  email: string,
  candidates: Array<string | null | undefined>,
): string {
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) {
      return trimmed.slice(0, 60);
    }
  }

  const emailLocalPart = email.split('@')[0]?.trim();
  if (emailLocalPart) {
    return emailLocalPart.slice(0, 60);
  }

  return 'Player';
}
