// Configurações do sistema anti-spam
const config = require('../../config.json');

function parseIntList(rawValue) {
  const values = [];
  if (!rawValue) return values;

  const items = rawValue.split(/[;,]/);
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;

    try {
      const number = parseInt(trimmed);
      if (number > 0) {
        values.push(number);
      }
    } catch (err) {
      console.log(`[AVISO] Valor inteiro inválido ignorado: ${trimmed}`);
    }
  }

  return values;
}

function parseDomainList(rawValue) {
  if (!rawValue) return [];

  const domainPattern = /^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;
  const domains = [];
  const items = rawValue.split(/[;,]/);

  for (const item of items) {
    let value = item.trim().toLowerCase();
    if (!value) continue;

    let host;
    if (value.startsWith('http://') || value.startsWith('https://')) {
      try {
        host = new URL(value).hostname.toLowerCase();
      } catch (err) {
        continue;
      }
    } else {
      host = value.split('/')[0];
    }

    host = host.split(':')[0];
    if (host.startsWith('www.')) {
      host = host.substring(4);
    }

    if (host && domainPattern.test(host)) {
      domains.push(host);
    } else if (host) {
      console.log(`[AVISO] Domínio inválido ignorado no ALLOWED_DOMAINS: ${value}`);
    }
  }

  return domains;
}

function parseBool(rawValue, defaultValue = false) {
  if (rawValue === null || rawValue === undefined) return defaultValue;
  return ['1', 'true', 'yes', 'on', 'sim'].includes(String(rawValue).trim().toLowerCase());
}

const ANTISPAM_CONFIG = {
  enabled: parseBool(process.env.ANTISPAM_ENABLED || 'true', true),
  
  flood_limit: parseInt(process.env.FLOOD_LIMIT || '3') || 3,
  flood_window_sec: parseInt(process.env.FLOOD_WINDOW_SEC || '5') || 5,

  timeout_steps_minutes: parseIntList(process.env.TIMEOUT_STEPS_MINUTES || '10,60,1440,4320') || [10, 60, 1440, 4320],

  score_threshold: parseInt(process.env.SCORE_THRESHOLD || '50') || 50,

  message_similarity_threshold: parseFloat(process.env.MESSAGE_SIMILARITY_THRESHOLD || '0.85') || 0.85,

  external_link_score: parseInt(process.env.EXTERNAL_LINK_SCORE || '55') || 55,
  allow_discord_invites: parseBool(process.env.ALLOW_DISCORD_INVITES || 'false', false),
  allowed_domains: parseDomainList(
    process.env.ALLOWED_DOMAINS || 
    'discord.com,discord.gg,discordapp.com,cdn.discordapp.com,media.discordapp.net,tenor.com,media.tenor.com,youtube.com,youtu.be,github.com'
  ),

  exempt_role_ids: (process.env.EXEMPT_ROLE_IDS || '').split(',')
    .map(i => i.trim())
    .filter(i => i)
    .map(i => parseInt(i)),

  guildId: config.guildId,
};

module.exports = ANTISPAM_CONFIG;
