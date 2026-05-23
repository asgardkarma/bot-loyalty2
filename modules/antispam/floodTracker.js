// Rastreamento de flood e mensagens repetidas
const { similarity } = require('./utils');
const CONFIG = require('./config');

const floodTracker = new Map();

function checkFlood(guildId, userId, channelId, content, normalizedContent) {
  const now = Date.now();
  const windowMs = CONFIG.flood_window_sec * 1000;
  const key = `${guildId}:${userId}`;
  
  if (!floodTracker.has(key)) {
    floodTracker.set(key, { messages: [] });
  }
  
  const data = floodTracker.get(key);
  
  // Remove mensagens fora da janela
  data.messages = data.messages.filter(m => now - m.timestamp < windowMs);
  
  data.messages.push({
    channelId,
    original: content,
    normalized: normalizedContent,
    timestamp: now
  });
  
  const msgs = data.messages;

  // Flood no mesmo canal
  const sameChannel = msgs.filter(m => m.channelId === channelId);
  
  // Mensagens idênticas (mesmo conteúdo normalizado)
  const duplicates = sameChannel.filter(
    m => m.normalized === normalizedContent && normalizedContent
  ).length;

  if (duplicates >= 2) {
    return [true, `Conteúdo idêntico enviado ${duplicates}x no mesmo canal`];
  }

  // Mensagens muito similares
  const similarCount = sameChannel.filter(m => 
    m.normalized && 
    normalizedContent && 
    similarity(m.normalized, normalizedContent) >= CONFIG.message_similarity_threshold
  ).length;

  if (similarCount >= 2) {
    return [true, `Mensagens quase iguais (${similarCount}x) no mesmo canal`];
  }

  // Volume alto no mesmo canal
  if (sameChannel.length >= CONFIG.flood_limit) {
    return [true, `${sameChannel.length} msgs no mesmo canal em ${CONFIG.flood_window_sec}s`];
  }

  // Cross-channel: mesmo conteúdo em canais diferentes
  const channelsUsed = new Set(msgs.map(m => m.channelId));
  if (channelsUsed.size >= 2) {
    const uniqueContents = new Set(msgs.map(m => m.normalized).filter(n => n));
    if (uniqueContents.size <= 2) {
      return [true, `Mesmo conteúdo em ${channelsUsed.size} canais diferentes`];
    }
  }

  // Cross-channel: volume alto em 3+ canais
  if (channelsUsed.size >= 3 && msgs.length >= 4) {
    return [true, `Spam em ${channelsUsed.size} canais (${msgs.length} msgs em ${CONFIG.flood_window_sec}s)`];
  }

  return [false, ''];
}

module.exports = {
  checkFlood,
};
