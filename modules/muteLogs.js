const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    const guildId = newMember.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newMember.guild.channels.cache.get(configManager.getLogChannel(guildId, 'muteLogs'));
    if (!logChannel) return;

    try {
      // Detecta timeout (mute temporário)
      if (oldMember.communicationDisabledUntil !== newMember.communicationDisabledUntil) {
        const auditLogs = await newMember.guild.fetchAuditLogs({
          type: AuditLogEvent.MemberUpdate,
          limit: 1,
        });

        const log = auditLogs.entries.first();
        const executor = log?.executor;

        // Membro foi mutado
        if (newMember.communicationDisabledUntil) {
          const duration = Math.floor((newMember.communicationDisabledUntil - Date.now()) / 1000);
          const reason = log?.reason || 'Nenhuma razão fornecida';

          const description = [
            `👤 **Membro:** ${LoggerUtil.formatUserMention(newMember.id)} (${newMember.user.tag})`,
            `🔇 **Mutado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
            `⏱️ **Duração:** ${duration > 0 ? `${Math.floor(duration / 60)} minutos` : 'Permanente'}`,
            `📋 **Razão:** ${reason}`,
            `🕐 **Até:** ${LoggerUtil.formatTimestamp(newMember.communicationDisabledUntil)}`,
          ].join('\n');

          const component = LoggerUtil.createLogComponent(
        '🔇 Membro Mutado',
        description
      );

          await logChannel.send(component);
        }
        // Membro foi desmutado
        else {
          const description = [
            `👤 **Membro:** ${LoggerUtil.formatUserMention(newMember.id)} (${newMember.user.tag})`,
            `🔊 **Desmutado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
            `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
          ].join('\n');

          const component = LoggerUtil.createLogComponent(
        '🔊 Membro Desmutado',
        description
      );

          await logChannel.send(component);
        }
      }
    } catch (error) {
      console.error('Erro ao registrar mute/unmute:', error);
    }
  },
};
