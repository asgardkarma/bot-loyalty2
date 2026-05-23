const configManager = require('../../utils/configManager');

function getBlacklist(guildId) {
  const guildConfig = configManager.getGuildConfig(guildId);
  return guildConfig?.security?.blacklist?.users || [];
}

function isBlacklisted(guildId, userId) {
  const blacklist = getBlacklist(guildId);
  return blacklist.some(entry => entry.id === userId);
}

async function handleBlacklistedUser(member) {
  if (!isBlacklisted(member.guild.id, member.id)) return;
  
  const blacklist = getBlacklist(member.guild.id);
  const entry = blacklist.find(e => e.id === member.id);
  
  console.log(`🚫 Usuário blacklisted tentou entrar: ${member.user.tag} (${member.id})`);
  console.log(`   Motivo: ${entry?.reason || 'Não especificado'}`);
  
  try {
    await member.ban({ 
      reason: `Blacklist: ${entry?.reason || 'Usuário bloqueado permanentemente'}` 
    });
    console.log(`🔨 ${member.user.tag} banido automaticamente (blacklist)`);
  } catch (error) {
    console.error(`Erro ao banir usuário blacklisted ${member.user.tag}:`, error);
  }
}

module.exports = {
  getBlacklist,
  isBlacklisted,
  handleBlacklistedUser
};
