const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    const guildId = member.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = member.guild.channels.cache.get(configManager.getLogChannel(guildId, 'moderation'));
    if (!logChannel) return;

    try {
      // Aguardar um pouco para o audit log ser criado
      await new Promise(resolve => setTimeout(resolve, 500));

      const kickLogs = await member.guild.fetchAuditLogs({
        type: AuditLogEvent.MemberKick,
        limit: 1,
      });

      const kickLog = kickLogs.entries.first();

      // Verificar se foi um kick (não apenas saída)
      if (kickLog && kickLog.target.id === member.id && Date.now() - kickLog.createdTimestamp < 5000) {
        const executor = kickLog.executor;
        const reason = kickLog.reason || 'Nenhuma razão fornecida';

        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🆔 **ID:** ${member.id}`,
          `👮 **Expulso por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
          `📝 **Razão:** ${reason}`,
          `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
          '🚪 Membro Expulso',
          description
        );

        await logChannel.send(component);
      }
    } catch (error) {
      console.error('Erro ao registrar expulsão:', error);
    }
  },
};
