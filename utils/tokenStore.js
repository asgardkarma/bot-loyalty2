const fs = require('fs');
const path = require('path');
const axios = require('axios');

/**
 * TokenStore
 * ----------
 * Persiste os tokens OAuth2 do Discord em `data/sessions/<userId>.json`.
 *
 * Por que em disco e não na sessão?
 * - Sobrevive a reinício do processo (Railway, deploy, crash).
 * - Tokens nunca chegam ao navegador: o cookie de sessão guarda só o session id,
 *   o access_token/refresh_token ficam server-side.
 * - Permite refresh transparente (lazy) sem o usuário precisar relogar.
 *
 * Formato do arquivo:
 * {
 *   "userId":       "123456789012345678",
 *   "accessToken":  "...",
 *   "refreshToken": "...",
 *   "expiresAt":    1716345600000,    // epoch ms
 *   "scope":        "identify guilds",
 *   "updatedAt":    1715740800000
 * }
 */
class TokenStore {
  constructor() {
    this.sessionsPath = path.join(__dirname, '../data/sessions');
    if (!fs.existsSync(this.sessionsPath)) {
      fs.mkdirSync(this.sessionsPath, { recursive: true });
    }
  }

  _filePath(userId) {
    // Defesa contra path traversal: aceita só ids numéricos do Discord.
    if (typeof userId !== 'string' || !/^\d{5,32}$/.test(userId)) {
      throw new Error(`userId inválido: ${userId}`);
    }
    return path.join(this.sessionsPath, `${userId}.json`);
  }

  save(userId, { accessToken, refreshToken, expiresAt, scope }) {
    const payload = {
      userId,
      accessToken,
      refreshToken,
      expiresAt,
      scope: scope || 'identify guilds',
      updatedAt: Date.now()
    };
    fs.writeFileSync(this._filePath(userId), JSON.stringify(payload, null, 2), 'utf-8');
    return payload;
  }

  get(userId) {
    try {
      const file = this._filePath(userId);
      if (!fs.existsSync(file)) return null;
      return JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch (err) {
      console.error('❌ TokenStore.get:', err.message);
      return null;
    }
  }

  delete(userId) {
    try {
      const file = this._filePath(userId);
      if (fs.existsSync(file)) fs.unlinkSync(file);
      return true;
    } catch (err) {
      console.error('❌ TokenStore.delete:', err.message);
      return false;
    }
  }

  /**
   * Garante que o access_token é válido.
   * Se estiver expirado (ou prestes a expirar dentro do `leewayMs`), faz refresh.
   * Retorna os tokens atualizados ou `null` se não foi possível recuperar.
   */
  async ensureValid(userId, { clientId, clientSecret, leewayMs = 60_000 }) {
    const data = this.get(userId);
    if (!data) return null;

    // Ainda válido — nada a fazer.
    if (Date.now() < data.expiresAt - leewayMs) {
      return data;
    }

    // Expirado e sem refresh_token — não tem como recuperar.
    if (!data.refreshToken) {
      this.delete(userId);
      return null;
    }

    try {
      const resp = await axios.post(
        'https://discord.com/api/oauth2/token',
        new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: data.refreshToken
        }),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          auth: { username: clientId, password: clientSecret },
          timeout: 10_000
        }
      );

      const refreshed = this.save(userId, {
        accessToken: resp.data.access_token,
        // Discord pode rotacionar o refresh_token; se não vier, mantém o anterior.
        refreshToken: resp.data.refresh_token || data.refreshToken,
        expiresAt: Date.now() + resp.data.expires_in * 1000,
        scope: resp.data.scope
      });

      console.log(`🔄 Token Discord renovado para ${userId}`);
      return refreshed;
    } catch (err) {
      console.error(
        `❌ Falha ao renovar token de ${userId}:`,
        err.response?.data || err.message
      );
      // Refresh falhou (token revogado, expirado etc.) — força novo login.
      this.delete(userId);
      return null;
    }
  }

  /**
   * Tenta revogar o token no Discord. Best-effort, não joga erro pra cima.
   */
  async revoke(userId, { clientId, clientSecret }) {
    const data = this.get(userId);
    if (!data?.accessToken) return false;

    try {
      await axios.post(
        'https://discord.com/api/oauth2/token/revoke',
        new URLSearchParams({
          token: data.accessToken,
          token_type_hint: 'access_token'
        }),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          auth: { username: clientId, password: clientSecret },
          timeout: 5_000
        }
      );
      return true;
    } catch (err) {
      console.warn(
        `⚠️  Revogação de token falhou para ${userId}:`,
        err.response?.data || err.message
      );
      return false;
    } finally {
      this.delete(userId);
    }
  }
}

module.exports = new TokenStore();
