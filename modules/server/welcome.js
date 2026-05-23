const { Events } = require('discord.js');
const configManager = require('../../utils/configManager');

function formatMessage(message, member) {
  return message
    .replace(/{user}/g, `<@${member.id}>`)
    .replace(/{username}/g, member.user.username)
    .replace(/{server}/g, member.guild.name)
    .replace(/{memberCount}/g, member.guild.memberCount.toString());
}

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    const guildConfig = configManager.getGuildConfig(member.guild.id);
    if (!guildConfig) return;
    
    const config = guildConfig.welcome;
    if (!config || !config.enabled) return;
    
    try {
      // Mensagem no servidor
      if (config.channelId) {
        const channel = member.guild.channels.cache.get(config.channelId);
        if (channel) {
          const message = formatMessage(config.message, member);
          await channel.send({
            content: message,
            allowedMentions: { parse: ['users'] }
          });
          console.log(`✅ Mensagem de boas-vindas enviada para ${member.user.tag}`);
        }
      }
      
      // Mensagem na DM
      if (config.dmEnabled && config.dmMessage) {
        try {
          const dmMessage = formatMessage(config.dmMessage, member);
          await member.send(dmMessage);
          console.log(`📨 DM de boas-vindas enviada para ${member.user.tag}`);
        } catch (error) {
          console.log(`⚠️ Não foi possível enviar DM para ${member.user.tag}`);
        }
      }
    } catch (error) {
      console.error('Erro no sistema de boas-vindas:', error);
    }
  }
};
