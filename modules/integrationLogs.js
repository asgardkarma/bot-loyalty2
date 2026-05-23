const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildIntegrationsUpdate,
  async execute(guild) {
    const guildId = guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = guild.channels.cache.get(configManager.getLogChannel(guildId, 'integration'));
    if (!logChannel) return;

    try {
      const auditLogs = await guild.fetchAuditLogs({
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      let actionType = 'Integração Atualizada';
      if (log) {
        if (log.action === AuditLogEvent.BotAdd) {
          actionType = 'Bot Adicionado';
        } else if (log.action === AuditLogEvent.WebhookCreate) {
          actionType = 'Webhook Criado';
        } else if (log.action === AuditLogEvent.WebhookDelete) {
          actionType = 'Webhook Deletado';
        } else if (log.action === AuditLogEvent.WebhookUpdate) {
          actionType = 'Webhook Atualizado';
        }
      }

      const description = [
        `🔧 **Tipo:** ${actionType}`,
        `👤 **Ação por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔧 Integração Atualizada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de integração:', error);
    }
  },
};

// Webhook específico
module.exports.webhookUpdate = {
  name: Events.WebhooksUpdate,
  async execute(channel) {
    const guildId = guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = channel.guild.channels.cache.get(configManager.getLogChannel(guildId, 'integration'));
    if (!logChannel) return;

    try {
      const auditLogs = await channel.guild.fetchAuditLogs({
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `📍 **Canal:** <#${channel.id}>`,
        `🔧 **Ação:** Webhooks atualizados`,
        `👤 **Ação por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔗 Webhooks Atualizados',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de webhook:', error);
    }
  },
};
