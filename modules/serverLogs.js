const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildUpdate,
  async execute(oldGuild, newGuild) {
    const guildId = newGuild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newGuild.channels.cache.get(configManager.getLogChannel(guildId, 'serverUpdate'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldGuild.name !== newGuild.name) {
        changes.push(`📝 **Nome:** ${oldGuild.name} → ${newGuild.name}`);
      }
      
      if (oldGuild.icon !== newGuild.icon) {
        changes.push(`🖼️ **Ícone:** Alterado`);
      }

      if (oldGuild.banner !== newGuild.banner) {
        changes.push(`🎨 **Banner:** ${oldGuild.banner ? 'Alterado' : 'Adicionado'}`);
      }

      if (oldGuild.description !== newGuild.description) {
        changes.push(`📋 **Descrição:** ${oldGuild.description || 'Nenhuma'} → ${newGuild.description || 'Nenhuma'}`);
      }

      if (oldGuild.verificationLevel !== newGuild.verificationLevel) {
        const levels = ['Nenhuma', 'Baixa', 'Média', 'Alta', 'Muito Alta'];
        changes.push(`🔒 **Verificação:** ${levels[oldGuild.verificationLevel]} → ${levels[newGuild.verificationLevel]}`);
      }

      if (oldGuild.explicitContentFilter !== newGuild.explicitContentFilter) {
        const filters = ['Desabilitado', 'Sem cargo', 'Todos'];
        changes.push(`🔞 **Filtro de conteúdo:** ${filters[oldGuild.explicitContentFilter]} → ${filters[newGuild.explicitContentFilter]}`);
      }

      if (oldGuild.afkChannelId !== newGuild.afkChannelId) {
        changes.push(`💤 **Canal AFK:** ${oldGuild.afkChannelId ? `<#${oldGuild.afkChannelId}>` : 'Nenhum'} → ${newGuild.afkChannelId ? `<#${newGuild.afkChannelId}>` : 'Nenhum'}`);
      }

      if (oldGuild.systemChannelId !== newGuild.systemChannelId) {
        changes.push(`📢 **Canal de sistema:** ${oldGuild.systemChannelId ? `<#${oldGuild.systemChannelId}>` : 'Nenhum'} → ${newGuild.systemChannelId ? `<#${newGuild.systemChannelId}>` : 'Nenhum'}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newGuild.fetchAuditLogs({
        type: AuditLogEvent.GuildUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🏰 **Servidor:** ${newGuild.name}`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Servidor Atualizado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de servidor:', error);
    }
  },
};
