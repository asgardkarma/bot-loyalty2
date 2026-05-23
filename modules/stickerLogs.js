const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildStickerCreate,
  async execute(sticker) {
    const guildId = sticker.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = sticker.guild.channels.cache.get(configManager.getLogChannel(guildId, 'sticker'));
    if (!logChannel) return;

    try {
      const auditLogs = await sticker.guild.fetchAuditLogs({
        type: AuditLogEvent.StickerCreate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🎨 **Sticker:** ${sticker.name}`,
        `🆔 **ID:** ${sticker.id}`,
        `📝 **Descrição:** ${sticker.description || 'Nenhuma'}`,
        `🏷️ **Tags:** ${sticker.tags || 'Nenhuma'}`,
        `🔗 **URL:** ${sticker.url}`,
        `👤 **Criado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Sticker Criado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de sticker:', error);
    }
  },
};

module.exports.stickerDelete = {
  name: Events.GuildStickerDelete,
  async execute(sticker) {
    const guildId = sticker.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = sticker.guild.channels.cache.get(configManager.getLogChannel(guildId, 'sticker'));
    if (!logChannel) return;

    try {
      const auditLogs = await sticker.guild.fetchAuditLogs({
        type: AuditLogEvent.StickerDelete,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🎨 **Sticker:** ${sticker.name}`,
        `🆔 **ID:** ${sticker.id}`,
        `📝 **Descrição:** ${sticker.description || 'Nenhuma'}`,
        `👤 **Deletado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Sticker Deletado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de sticker:', error);
    }
  },
};

module.exports.stickerUpdate = {
  name: Events.GuildStickerUpdate,
  async execute(oldSticker, newSticker) {
    const guildId = sticker.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newSticker.guild.channels.cache.get(configManager.getLogChannel(guildId, 'sticker'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldSticker.name !== newSticker.name) {
        changes.push(`📝 **Nome:** ${oldSticker.name} → ${newSticker.name}`);
      }

      if (oldSticker.description !== newSticker.description) {
        changes.push(`📋 **Descrição:** ${oldSticker.description || 'Nenhuma'} → ${newSticker.description || 'Nenhuma'}`);
      }

      if (oldSticker.tags !== newSticker.tags) {
        changes.push(`🏷️ **Tags:** ${oldSticker.tags || 'Nenhuma'} → ${newSticker.tags || 'Nenhuma'}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newSticker.guild.fetchAuditLogs({
        type: AuditLogEvent.StickerUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🎨 **Sticker:** ${newSticker.name}`,
        `🆔 **ID:** ${newSticker.id}`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Sticker Atualizado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de sticker:', error);
    }
  },
};
