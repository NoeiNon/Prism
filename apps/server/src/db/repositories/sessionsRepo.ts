import crypto from 'node:crypto';
import type { DbExecutor } from '../pool.js';
import { decryptSecret, encryptSecret } from '../../security/crypto.js';

export type OAuthGuildSnapshot = {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
};

export type DashboardSession = {
  id: string;
  userId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  oauthAccessToken: string;
  guilds: OAuthGuildSnapshot[];
  csrfToken: string;
  expiresAt: Date;
};

type SessionRow = {
  id: string;
  user_id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  encrypted_oauth_access_token: string;
  guilds_snapshot: OAuthGuildSnapshot[];
  csrf_token: string;
  expires_at: Date | string;
};

export class SessionsRepository {
  constructor(
    private readonly db: DbExecutor,
    private readonly encryptionKey: string,
  ) {}

  async create(input: {
    userId: string;
    username: string;
    globalName: string | null;
    avatar: string | null;
    oauthAccessToken: string;
    guilds: OAuthGuildSnapshot[];
    ttlMs?: number;
  }): Promise<DashboardSession> {
    const id = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + (input.ttlMs ?? 7 * 24 * 60 * 60 * 1000));
    const encryptedToken = encryptSecret(input.oauthAccessToken, this.encryptionKey);

    await this.db.query(
      `INSERT INTO dashboard_sessions (
        id, user_id, username, global_name, avatar,
        encrypted_oauth_access_token, guilds_snapshot, csrf_token, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
      [
        id,
        input.userId,
        input.username,
        input.globalName,
        input.avatar,
        encryptedToken,
        JSON.stringify(input.guilds),
        csrfToken,
        expiresAt.toISOString(),
      ],
    );

    return {
      id,
      userId: input.userId,
      username: input.username,
      globalName: input.globalName,
      avatar: input.avatar,
      oauthAccessToken: input.oauthAccessToken,
      guilds: input.guilds,
      csrfToken,
      expiresAt,
    };
  }

  async getValidById(id: string): Promise<DashboardSession | null> {
    const res = await this.db.query<SessionRow>(
      'SELECT * FROM dashboard_sessions WHERE id = $1 LIMIT 1',
      [id],
    );
    const row = res.rows[0];
    if (!row) return null;

    const expiresAt = new Date(row.expires_at);
    if (expiresAt.getTime() <= Date.now()) {
      await this.deleteById(id);
      return null;
    }

    return {
      id: row.id,
      userId: row.user_id,
      username: row.username,
      globalName: row.global_name,
      avatar: row.avatar,
      oauthAccessToken: decryptSecret(row.encrypted_oauth_access_token, this.encryptionKey),
      guilds: Array.isArray(row.guilds_snapshot) ? row.guilds_snapshot : [],
      csrfToken: row.csrf_token,
      expiresAt,
    };
  }

  async deleteById(id: string): Promise<void> {
    await this.db.query('DELETE FROM dashboard_sessions WHERE id = $1', [id]);
  }

  async pruneExpired(): Promise<void> {
    await this.db.query('DELETE FROM dashboard_sessions WHERE expires_at <= NOW()');
  }
}
