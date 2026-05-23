const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildBanAdd,
  async execute(ban) {
    const guildId = ban.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = ban.guild.channels.cache.get(configManager.getLogChannel(guildId, 'banLogs'));
    if (!logChannel) return;

    try {
      const auditLogs = await ban.guild.fetchAuditLogs({
        type: AuditLogEvent.MemberBanAdd,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;
      const reason = log?.reason || 'Nenhuma razão fornecida';

      const description = [
        `👤 **Usuário:** ${LoggerUtil.formatUserMention(ban.user.id)} (${ban.user.tag})`,
        `🆔 **ID:** ${ban.user.id}`,
        `🔨 **Banido por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `📋 **Razão:** ${reason}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔨 Usuário Banido',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar banimento:', error);
    }
  },
};

module.exports.banRemove = {
  name: Events.GuildBanRemove,
  async execute(ban) {
    const guildId = ban.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = ban.guild.channels.cache.get(configManager.getLogChannel(guildId, 'banLogs'));
    if (!logChannel) return;

    try {
      const auditLogs = await ban.guild.fetchAuditLogs({
        type: AuditLogEvent.MemberBanRemove,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `👤 **Usuário:** ${LoggerUtil.formatUserMention(ban.user.id)} (${ban.user.tag})`,
        `🆔 **ID:** ${ban.user.id}`,
        `✅ **Desbanido por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Usuário Desbanido',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar desbanimento:', error);
    }
  },
};
