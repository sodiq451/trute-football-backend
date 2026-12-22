export function parseAllowedOrigins(
  configuredOrigins: string | undefined,
  fallbackOrigin: string | undefined,
): string[] {
  const source =
    configuredOrigins?.trim() ||
    fallbackOrigin?.trim() ||
    'http://localhost:5173';

  return source
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: readonly string[],
): boolean {
  if (!origin) {
    return true;
  }

  return allowedOrigins.includes('*') || allowedOrigins.includes(origin);
}
