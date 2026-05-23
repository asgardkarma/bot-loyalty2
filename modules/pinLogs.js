const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.ChannelPinsUpdate,
  async execute(channel, time) {
    const guildId = channel.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = channel.guild.channels.cache.get(configManager.getLogChannel(guildId, 'pin'));
    if (!logChannel) return;

    try {
      // Buscar mensagens fixadas
      const pinnedMessages = await channel.messages.fetchPinned();
      
      // Buscar audit logs para descobrir quem fixou/desfixou
      const auditLogs = await channel.guild.fetchAuditLogs({
        type: AuditLogEvent.MessagePin,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      // Verificar se foi pin ou unpin comparando com o log anterior
      const isPinned = log && Date.now() - log.createdTimestamp < 5000;

      const description = [
        `📌 **Canal:** ${channel.name} (<#${channel.id}>)`,
        `📊 **Total de pins:** ${pinnedMessages.size}`,
        `👤 **Ação por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        isPinned ? '📌 Mensagem Fixada' : '📌 Mensagem Desfixada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar alteração de pins:', error);
    }
  },
};
