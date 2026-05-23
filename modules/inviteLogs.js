const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.InviteCreate,
  async execute(invite) {
    const guildId = invite.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = invite.guild.channels.cache.get(configManager.getLogChannel(guildId, 'invite'));
    if (!logChannel) return;

    try {
      const description = [
        `🔗 **Código:** ${invite.code}`,
        `📝 **URL:** https://discord.gg/${invite.code}`,
        `📍 **Canal:** ${invite.channel ? `<#${invite.channel.id}>` : 'Desconhecido'}`,
        `👤 **Criado por:** ${invite.inviter ? LoggerUtil.formatUserMention(invite.inviter.id) : 'Desconhecido'}`,
        `⏰ **Expira em:** ${invite.maxAge ? `${invite.maxAge / 3600} horas` : 'Nunca'}`,
        `🔢 **Usos máximos:** ${invite.maxUses || 'Ilimitado'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Convite Criado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de convite:', error);
    }
  },
};

module.exports.inviteDelete = {
  name: Events.InviteDelete,
  async execute(invite) {
    const guildId = invite.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = invite.guild.channels.cache.get(configManager.getLogChannel(guildId, 'invite'));
    if (!logChannel) return;

    try {
      const description = [
        `🔗 **Código:** ${invite.code}`,
        `📍 **Canal:** ${invite.channel ? `<#${invite.channel.id}>` : 'Desconhecido'}`,
        `👤 **Criado por:** ${invite.inviter ? LoggerUtil.formatUserMention(invite.inviter.id) : 'Desconhecido'}`,
        `📊 **Usos:** ${invite.uses || 0}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Convite Deletado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de convite:', error);
    }
  },
};
