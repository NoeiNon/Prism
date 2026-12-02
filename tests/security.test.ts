import { describe, expect, it } from 'vitest';
import {
  buildTokenHint,
  decryptSecret,
  encryptSecret,
  signHmac,
  verifyHmac,
} from '../apps/server/src/security/crypto.js';
import { redactSensitiveText } from '../apps/server/src/security/redact.js';
import { loadConfig } from '../apps/server/src/config/env.js';

const TEST_HEX_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Security: AES-256-GCM Encryption, HMAC & Redaction', () => {
  it('encrypts and decrypts webhook tokens with authenticated AES-256-GCM', () => {
    const rawToken = 'super-secret-discord-webhook-token-xyz123';
    const encrypted = encryptSecret(rawToken, TEST_HEX_KEY);

    expect(encrypted.startsWith('v1:')).toBe(true);
    expect(encrypted).not.toContain(rawToken);
    expect(decryptSecret(encrypted, TEST_HEX_KEY)).toBe(rawToken);
    expect(buildTokenHint(rawToken)).toBe('••••z123');
  });

  it('rejects tampered ciphertext', () => {
    const encrypted = encryptSecret('secret-token', TEST_HEX_KEY);
    const parts = encrypted.split(':');
    parts[3] = parts[3].replace(/./, (c) => (c === 'a' ? 'b' : 'a'));
    expect(() => decryptSecret(parts.join(':'), TEST_HEX_KEY)).toThrow();
  });

  it('verifies HMAC signed session cookies safely', () => {
    const sig = signHmac('session-abc', 'my-strong-session-secret-32-chars-plus');
    expect(verifyHmac('session-abc', sig, 'my-strong-session-secret-32-chars-plus')).toBe(true);
    expect(verifyHmac('session-xyz', sig, 'my-strong-session-secret-32-chars-plus')).toBe(false);
  });

  it('redacts Discord webhook URLs and Bot/Bearer tokens from log strings', () => {
    const dirty =
      'Failed POST https://discord.com/api/v10/webhooks/123456789012345678/AbCdEfGh_12345 with Bot MTAxSecretToken.XYZ';
    const clean = redactSensitiveText(dirty);
    expect(clean).not.toContain('AbCdEfGh_12345');
    expect(clean).not.toContain('MTAxSecretToken.XYZ');
    expect(clean).toContain('[REDACTED_TOKEN]');
    expect(clean).toContain('Bot [REDACTED]');
  });

  it('validates required environment config via Zod', () => {
    expect(() =>
      loadConfig({
        ENCRYPTION_KEY: 'short',
      } as NodeJS.ProcessEnv),
    ).toThrow(/Invalid Lux Prism Guardian configuration/);
  });
});
