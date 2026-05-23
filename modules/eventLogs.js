const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildScheduledEventCreate,
  async execute(event) {
    const guildId = scheduledEvent.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = event.guild.channels.cache.get(configManager.getLogChannel(guildId, 'event'));
    if (!logChannel) return;

    try {
      const auditLogs = await event.guild.fetchAuditLogs({
        type: AuditLogEvent.GuildScheduledEventCreate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `📅 **Evento:** ${event.name}`,
        `🆔 **ID:** ${event.id}`,
        `📝 **Descrição:** ${event.description || 'Nenhuma'}`,
        `📍 **Local:** ${event.channel ? `<#${event.channel.id}>` : event.entityMetadata?.location || 'Externo'}`,
        `⏰ **Início:** <t:${Math.floor(event.scheduledStartTimestamp / 1000)}:F>`,
        `⏱️ **Fim:** ${event.scheduledEndTimestamp ? `<t:${Math.floor(event.scheduledEndTimestamp / 1000)}:F>` : 'Não definido'}`,
        `👤 **Criado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Evento Criado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de evento:', error);
    }
  },
};

module.exports.eventDelete = {
  name: Events.GuildScheduledEventDelete,
  async execute(event) {
    const guildId = scheduledEvent.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = event.guild.channels.cache.get(configManager.getLogChannel(guildId, 'event'));
    if (!logChannel) return;

    try {
      const auditLogs = await event.guild.fetchAuditLogs({
        type: AuditLogEvent.GuildScheduledEventDelete,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `📅 **Evento:** ${event.name}`,
        `🆔 **ID:** ${event.id}`,
        `📝 **Descrição:** ${event.description || 'Nenhuma'}`,
        `👤 **Deletado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Evento Deletado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de evento:', error);
    }
  },
};

module.exports.eventUpdate = {
  name: Events.GuildScheduledEventUpdate,
  async execute(oldEvent, newEvent) {
    const guildId = scheduledEvent.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newEvent.guild.channels.cache.get(configManager.getLogChannel(guildId, 'event'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldEvent.name !== newEvent.name) {
        changes.push(`📝 **Nome:** ${oldEvent.name} → ${newEvent.name}`);
      }

      if (oldEvent.description !== newEvent.description) {
        changes.push(`📋 **Descrição:** ${oldEvent.description || 'Nenhuma'} → ${newEvent.description || 'Nenhuma'}`);
      }

      if (oldEvent.scheduledStartTimestamp !== newEvent.scheduledStartTimestamp) {
        changes.push(`⏰ **Início:** <t:${Math.floor(oldEvent.scheduledStartTimestamp / 1000)}:F> → <t:${Math.floor(newEvent.scheduledStartTimestamp / 1000)}:F>`);
      }

      if (oldEvent.status !== newEvent.status) {
        const statuses = ['Agendado', 'Ativo', 'Concluído', 'Cancelado'];
        changes.push(`📊 **Status:** ${statuses[oldEvent.status - 1]} → ${statuses[newEvent.status - 1]}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newEvent.guild.fetchAuditLogs({
        type: AuditLogEvent.GuildScheduledEventUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `📅 **Evento:** ${newEvent.name}`,
        `🆔 **ID:** ${newEvent.id}`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Evento Atualizado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de evento:', error);
    }
  },
};
