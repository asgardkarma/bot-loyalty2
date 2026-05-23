const configManager = require('../../utils/configManager');

// Rastreamento de entradas
const joinTracker = new Map();

function checkRaid(guildId) {
  const guildConfig = configManager.getGuildConfig(guildId);
  const config = guildConfig?.security?.antiRaid;
  
  if (!config || !config.enabled) return false;
  
  const now = Date.now();
  const key = guildId;
  
  if (!joinTracker.has(key)) {
    joinTracker.set(key, []);
  }
  
  const joins = joinTracker.get(key);
  
  // Remover entradas antigas
  const validJoins = joins.filter(timestamp => now - timestamp < config.timeWindow * 1000);
  joinTracker.set(key, validJoins);
  
  // Adicionar nova entrada
  validJoins.push(now);
  
  // Verificar se excedeu o limite
  if (validJoins.length > config.joinLimit) {
    console.log(`🚨 RAID DETECTADO em ${guildId}: ${validJoins.length} entradas em ${config.timeWindow}s`);
    return true;
  }
  
  return false;
}

function resetTracker(guildId) {
  joinTracker.delete(guildId);
}

module.exports = {
  checkRaid,
  resetTracker
};
