// Detector de spam baseado em padrões e análise de conteúdo
const { extractDomains, isAllowedDomain } = require('./utils');
const CONFIG = require('./config');

const SPAM_PATTERNS = [
  {
    key: 'discord_invite',
    name: 'Convite Discord externo',
    regex: /(?:discord\.gg|discord(?:app)?\.com\/invite)\/[a-zA-Z0-9-]+/i,
    score: 80,
  },
  {
    name: 'Crypto / NFT / Airdrop',
    regex: /\b(airdrop|nft|free\s*crypto|pump|giveaway.*token|mint\s*now|claim.*token|presale)\b/i,
    score: 70,
  },
  {
    name: 'Golpe estilo "Elon Musk"',
    regex: /\b(elon\s*musk|elon)\b.{0,60}\b(crypto|bitcoin|btc|eth|token|double|investment)\b/i,
    score: 90,
  },
  {
    name: 'Spam NSFW / Cam',
    regex: /\b(cam\s*girl|camgirl|nsfw|onlyfans|only\s*fans|join.*cam|cam.*discord)\b/i,
    score: 95,
  },
  {
    name: 'Link encurtado suspeito',
    regex: /\b(bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|short\.gg)\b.{0,40}\b(free|earn|join|click)\b/i,
    score: 75,
  },
  {
    name: 'Promessa de dinheiro',
    regex: /\b(earn|ganhe|ganhar|lucre)\b.{0,30}(\$|USD|BRL|reais)/i,
    score: 65,
  },
];

const MEDIA_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.mov', '.avi']);

function analyzeMessage(message, normalizedContent) {
  let totalScore = 0;
  const reasons = [];
  const content = message.content;

  // Padrões de texto
  for (const pattern of SPAM_PATTERNS) {
    if (pattern.key === 'discord_invite' && CONFIG.allow_discord_invites) {
      continue;
    }
    if (pattern.regex.test(content)) {
      totalScore += pattern.score;
      reasons.push(pattern.name);
    }
  }

  // Links externos fora da whitelist
  const blockedDomains = [...new Set(
    extractDomains(content).filter(domain => !isAllowedDomain(domain, CONFIG.allowed_domains))
  )].sort();

  if (blockedDomains.length > 0) {
    totalScore += CONFIG.external_link_score;
    const preview = blockedDomains.slice(0, 4).join(', ');
    const suffix = blockedDomains.length > 4 ? '...' : '';
    reasons.push(`Link externo fora da whitelist: ${preview}${suffix}`);
  }

  // @everyone / @here
  if (message.mentions.everyone) {
    totalScore += 100;
    reasons.push('Menção @everyone ou @here');
  }

  // 3+ usuários mencionados
  const uniqueMentions = new Set(message.mentions.users.map(u => u.id));
  if (uniqueMentions.size >= 3) {
    totalScore += 70;
    reasons.push(`Múltiplas menções (${uniqueMentions.size} usuários)`);
  }

  // 2+ arquivos de mídia
  const mediaAttachments = message.attachments.filter(a =>
    Array.from(MEDIA_EXTENSIONS).some(ext => a.name.toLowerCase().endsWith(ext))
  );

  if (mediaAttachments.size >= 2) {
    totalScore += 80;
    reasons.push(`${mediaAttachments.size} arquivos de mídia anexados`);
  }

  // Texto com alta obfuscação
  if (content && content.length >= 10 && normalizedContent.length <= Math.max(4, content.length / 4)) {
    totalScore += 20;
    reasons.push('Texto com alta obfuscação/símbolos');
  }

  // Bônus por combinações suspeitas
  const hasMention = message.mentions.everyone || uniqueMentions.size >= 3;
  const hasDiscordLink = /(?:discord\.gg|discord(?:app)?\.com\/invite)\/[a-zA-Z0-9-]+/i.test(content);

  if (hasMention && hasDiscordLink) {
    totalScore += 30;
    reasons.push('Combinação: menção + convite Discord');
  }

  if (hasMention && mediaAttachments.size >= 2) {
    totalScore += 30;
    reasons.push('Combinação: menção + múltiplos anexos');
  }

  if (mediaAttachments.size >= 2 && hasDiscordLink) {
    totalScore += 30;
    reasons.push('Combinação: múltiplos anexos + convite Discord');
  }

  return [Math.min(totalScore, 100), reasons];
}

module.exports = {
  analyzeMessage,
};
