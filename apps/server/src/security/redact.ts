const WEBHOOK_URL_REGEX = /(https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/)([A-Za-z0-9._-]+)/gi;

/**
 * Redacts Discord webhook tokens and bot/bearer tokens from arbitrary error/log strings.
 */
export function redactSensitiveText(input: string): string {
  return input
    .replace(WEBHOOK_URL_REGEX, '$1[REDACTED_TOKEN]')
    .replace(/(Bot|Bearer)\s+[A-Za-z0-9._-]+/gi, '$1 [REDACTED]');
}

export function safeErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return redactSensitiveText(err.message);
  }
  return redactSensitiveText(String(err));
}
