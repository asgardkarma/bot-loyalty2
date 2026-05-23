const { 
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require('discord.js');
const config = require('../config.json');

module.exports = {
  name: 'status',
  description: 'Mostra o status dos canais de log',
  async execute(message, args) {
    const guild = message.guild;
    const logStatus = [];

    const logTypes = {
      channelsUpdate: '📝 Canais',
      rolesUpdate: '🎭 Cargos',
      membersUpdate: '👥 Membros',
      messageLogs: '💬 Mensagens',
      banLogs: '🔨 Banimentos',
      voiceLogs: '🔊 Voz',
      muteLogs: '🔇 Mutes',
    };

    for (const [key, name] of Object.entries(logTypes)) {
      const channelId = config.logChannels[key];
      const channel = guild.channels.cache.get(channelId);
      
      if (channel) {
        logStatus.push(`✅ ${name}: <#${channelId}>`);
      } else {
        logStatus.push(`❌ ${name}: Canal não encontrado`);
      }
    }

    const container = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**📊 Status do Sistema de Logs**\n\n` +
          `🤖 **Bot:** ${message.client.user.tag}\n` +
          `🆔 **Guild ID:** ${config.guildId}\n` +
          `⚙️ **Prefixo:** ${config.prefix}\n\n` +
          `**Status dos Logs:**\n` +
          logStatus.join('\n')
        )
      );

    await message.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  },
};
