const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildEmojiCreate,
  async execute(emoji) {
    const guildId = emoji.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = emoji.guild.channels.cache.get(configManager.getLogChannel(guildId, 'emoji'));
    if (!logChannel) return;

    try {
      const auditLogs = await emoji.guild.fetchAuditLogs({
        type: AuditLogEvent.EmojiCreate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `😀 **Emoji:** ${emoji} (${emoji.name})`,
        `🆔 **ID:** ${emoji.id}`,
        `🔗 **URL:** ${emoji.url}`,
        `🎭 **Animado:** ${emoji.animated ? 'Sim' : 'Não'}`,
        `👤 **Criado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Emoji Criado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de emoji:', error);
    }
  },
};

module.exports.emojiDelete = {
  name: Events.GuildEmojiDelete,
  async execute(emoji) {
    const guildId = emoji.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = emoji.guild.channels.cache.get(configManager.getLogChannel(guildId, 'emoji'));
    if (!logChannel) return;

    try {
      const auditLogs = await emoji.guild.fetchAuditLogs({
        type: AuditLogEvent.EmojiDelete,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `😀 **Emoji:** ${emoji.name}`,
        `🆔 **ID:** ${emoji.id}`,
        `🎭 **Animado:** ${emoji.animated ? 'Sim' : 'Não'}`,
        `👤 **Deletado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Emoji Deletado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de emoji:', error);
    }
  },
};

module.exports.emojiUpdate = {
  name: Events.GuildEmojiUpdate,
  async execute(oldEmoji, newEmoji) {
    const guildId = emoji.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newEmoji.guild.channels.cache.get(configManager.getLogChannel(guildId, 'emoji'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldEmoji.name !== newEmoji.name) {
        changes.push(`📝 **Nome:** ${oldEmoji.name} → ${newEmoji.name}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newEmoji.guild.fetchAuditLogs({
        type: AuditLogEvent.EmojiUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `😀 **Emoji:** ${newEmoji}`,
        `🆔 **ID:** ${newEmoji.id}`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Emoji Atualizado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de emoji:', error);
    }
  },
};
