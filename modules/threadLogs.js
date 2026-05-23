const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.ThreadCreate,
  async execute(thread, newlyCreated) {
    const guildId = thread.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;
    if (!newlyCreated) return; // Ignorar threads antigas sendo carregadas

    const logChannel = thread.guild.channels.cache.get(configManager.getLogChannel(guildId, 'thread'));
    if (!logChannel) return;

    try {
      const description = [
        `🧵 **Thread:** ${thread.name}`,
        `🆔 **ID:** ${thread.id}`,
        `📍 **Canal pai:** <#${thread.parentId}>`,
        `👤 **Criado por:** ${thread.ownerId ? LoggerUtil.formatUserMention(thread.ownerId) : 'Desconhecido'}`,
        `🔒 **Privado:** ${thread.type === 12 ? 'Sim' : 'Não'}`,
        `⏰ **Auto-arquivar:** ${thread.autoArchiveDuration} minutos`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Thread Criada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de thread:', error);
    }
  },
};

module.exports.threadDelete = {
  name: Events.ThreadDelete,
  async execute(thread) {
    const guildId = thread.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = thread.guild.channels.cache.get(configManager.getLogChannel(guildId, 'thread'));
    if (!logChannel) return;

    try {
      const auditLogs = await thread.guild.fetchAuditLogs({
        type: AuditLogEvent.ThreadDelete,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🧵 **Thread:** ${thread.name}`,
        `🆔 **ID:** ${thread.id}`,
        `📍 **Canal pai:** <#${thread.parentId}>`,
        `👤 **Deletado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Thread Deletada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de thread:', error);
    }
  },
};

module.exports.threadUpdate = {
  name: Events.ThreadUpdate,
  async execute(oldThread, newThread) {
    const guildId = thread.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newThread.guild.channels.cache.get(configManager.getLogChannel(guildId, 'thread'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldThread.name !== newThread.name) {
        changes.push(`📝 **Nome:** ${oldThread.name} → ${newThread.name}`);
      }

      if (oldThread.archived !== newThread.archived) {
        changes.push(`📦 **Arquivado:** ${oldThread.archived ? 'Sim' : 'Não'} → ${newThread.archived ? 'Sim' : 'Não'}`);
      }

      if (oldThread.locked !== newThread.locked) {
        changes.push(`🔒 **Bloqueado:** ${oldThread.locked ? 'Sim' : 'Não'} → ${newThread.locked ? 'Sim' : 'Não'}`);
      }

      if (oldThread.autoArchiveDuration !== newThread.autoArchiveDuration) {
        changes.push(`⏰ **Auto-arquivar:** ${oldThread.autoArchiveDuration} min → ${newThread.autoArchiveDuration} min`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newThread.guild.fetchAuditLogs({
        type: AuditLogEvent.ThreadUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🧵 **Thread:** ${newThread.name}`,
        `🆔 **ID:** ${newThread.id}`,
        `📍 **Canal pai:** <#${newThread.parentId}>`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Thread Atualizada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de thread:', error);
    }
  },
};
