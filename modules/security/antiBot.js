const configManager = require('../../utils/configManager');

async function handleBot(member) {
  const guildConfig = configManager.getGuildConfig(member.guild.id);
  const config = guildConfig?.security?.antiBot;
  
  if (!config || !config.enabled) return;
  
  // Verificar whitelist
  if (config.whitelist && config.whitelist.includes(member.id)) {
    console.log(`✅ Bot ${member.user.tag} está na whitelist`);
    return;
  }
  
  console.log(`🤖 Bot detectado: ${member.user.tag} (${member.id})`);
  
  try {
    if (config.action === 'kick') {
      await member.kick('Anti-Bot: Bot não autorizado');
      console.log(`👢 Bot ${member.user.tag} expulso`);
    } else if (config.action === 'ban') {
      await member.ban({ reason: 'Anti-Bot: Bot não autorizado' });
      console.log(`🔨 Bot ${member.user.tag} banido`);
    }
  } catch (error) {
    console.error(`Erro ao remover bot ${member.user.tag}:`, error);
  }
}

module.exports = {
  handleBot
};
