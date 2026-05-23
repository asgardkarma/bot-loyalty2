const configManager = require('../../utils/configManager');

async function handleNewMember(member) {
  const guildConfig = configManager.getGuildConfig(member.guild.id);
  const config = guildConfig?.security?.antiFake;
  
  if (!config || !config.enabled) return;
  
  const accountAge = Date.now() - member.user.createdTimestamp;
  const accountAgeDays = accountAge / (1000 * 60 * 60 * 24);
  
  if (accountAgeDays < config.minAccountAge) {
    console.log(`🚫 Conta fake detectada: ${member.user.tag} (${accountAgeDays.toFixed(1)} dias)`);
    
    try {
      if (config.action === 'kick') {
        await member.kick(`Anti-Fake: Conta muito recente (${accountAgeDays.toFixed(1)} dias)`);
        console.log(`👢 ${member.user.tag} expulso (conta fake)`);
      } else if (config.action === 'ban') {
        await member.ban({ reason: `Anti-Fake: Conta muito recente (${accountAgeDays.toFixed(1)} dias)` });
        console.log(`🔨 ${member.user.tag} banido (conta fake)`);
      } else if (config.action === 'role' && config.verificationRole) {
        const role = member.guild.roles.cache.get(config.verificationRole);
        if (role) {
          await member.roles.add(role);
          console.log(`🏷️ Cargo de verificação dado a ${member.user.tag}`);
        }
      }
    } catch (error) {
      console.error(`Erro ao processar conta fake ${member.user.tag}:`, error);
    }
  }
}

module.exports = {
  handleNewMember
};
