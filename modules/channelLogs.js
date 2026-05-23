const { Events, AuditLogEvent, ChannelType } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.ChannelCreate,
  async execute(channel) {
    const guildId = channel.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config || channel.guild.id !== config.guildId) return;

    const logChannel = channel.guild.channels.cache.get(configManager.getLogChannel(guildId, 'channelsUpdate'));
    if (!logChannel) return;

    try {
      const auditLogs = await channel.guild.fetchAuditLogs({
        type: AuditLogEvent.ChannelCreate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const channelTypes = {
        [ChannelType.GuildText]: 'Texto',
        [ChannelType.GuildVoice]: 'Voz',
        [ChannelType.GuildCategory]: 'Categoria',
        [ChannelType.GuildAnnouncement]: 'Anúncio',
        [ChannelType.GuildStageVoice]: 'Palco',
        [ChannelType.GuildForum]: 'Fórum',
      };

      const description = [
        `📝 **Canal:** ${channel.name} (${channel.id})`,
        `📂 **Tipo:** ${channelTypes[channel.type] || 'Desconhecido'}`,
        `👤 **Criado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Canal Criado',
        description,
        'Ver Detalhes',
        LoggerUtil.generateButtonId(),
        0x00FF00 // Verde
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de canal:', error);
    }
  },
};

module.exports.channelDelete = {
  name: Events.ChannelDelete,
  async execute(channel) {
    const guildId = channel.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config || channel.guild.id !== config.guildId) return;

    const logChannel = channel.guild.channels.cache.get(configManager.getLogChannel(guildId, 'channelsUpdate'));
    if (!logChannel) return;

    try {
      const auditLogs = await channel.guild.fetchAuditLogs({
        type: AuditLogEvent.ChannelDelete,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `📝 **Canal:** ${channel.name} (${channel.id})`,
        `👤 **Deletado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Canal Deletado',
        description,
        'Ver Detalhes',
        LoggerUtil.generateButtonId(),
        0xFF0000 // Vermelho
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de canal:', error);
    }
  },
};

module.exports.channelUpdate = {
  name: Events.ChannelUpdate,
  async execute(oldChannel, newChannel) {
    const guildId = channel.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config || newChannel.guild.id !== config.guildId) return;

    const logChannel = newChannel.guild.channels.cache.get(configManager.getLogChannel(guildId, 'channelsUpdate'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldChannel.name !== newChannel.name) {
        changes.push(`📝 **Nome:** ${oldChannel.name} → ${newChannel.name}`);
      }
      
      if (oldChannel.topic !== newChannel.topic) {
        changes.push(`📋 **Tópico:** ${oldChannel.topic || 'Nenhum'} → ${newChannel.topic || 'Nenhum'}`);
      }

      if (oldChannel.nsfw !== newChannel.nsfw) {
        changes.push(`🔞 **NSFW:** ${oldChannel.nsfw ? 'Sim' : 'Não'} → ${newChannel.nsfw ? 'Sim' : 'Não'}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newChannel.guild.fetchAuditLogs({
        type: AuditLogEvent.ChannelUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `📝 **Canal:** ${newChannel.name} (${newChannel.id})`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Canal Atualizado',
        description,
        'Ver Detalhes',
        LoggerUtil.generateButtonId(),
        0xFFA500 // Laranja
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de canal:', error);
    }
  },
};
