const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildRoleCreate,
  async execute(role) {
    const guildId = role.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = role.guild.channels.cache.get(configManager.getLogChannel(guildId, 'rolesUpdate'));
    if (!logChannel) return;

    try {
      const auditLogs = await role.guild.fetchAuditLogs({
        type: AuditLogEvent.RoleCreate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🎭 **Cargo:** ${role.name} (${role.id})`,
        `🎨 **Cor:** ${role.hexColor}`,
        `👤 **Criado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Cargo Criado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar criação de cargo:', error);
    }
  },
};

module.exports.roleDelete = {
  name: Events.GuildRoleDelete,
  async execute(role) {
    const guildId = role.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = role.guild.channels.cache.get(configManager.getLogChannel(guildId, 'rolesUpdate'));
    if (!logChannel) return;

    try {
      const auditLogs = await role.guild.fetchAuditLogs({
        type: AuditLogEvent.RoleDelete,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🎭 **Cargo:** ${role.name} (${role.id})`,
        `👤 **Deletado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Cargo Deletado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de cargo:', error);
    }
  },
};

module.exports.roleUpdate = {
  name: Events.GuildRoleUpdate,
  async execute(oldRole, newRole) {
    const guildId = newRole.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newRole.guild.channels.cache.get(configManager.getLogChannel(guildId, 'rolesUpdate'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldRole.name !== newRole.name) {
        changes.push(`📝 **Nome:** ${oldRole.name} → ${newRole.name}`);
      }
      
      if (oldRole.hexColor !== newRole.hexColor) {
        changes.push(`🎨 **Cor:** ${oldRole.hexColor} → ${newRole.hexColor}`);
      }

      if (oldRole.hoist !== newRole.hoist) {
        changes.push(`📌 **Exibir separadamente:** ${oldRole.hoist ? 'Sim' : 'Não'} → ${newRole.hoist ? 'Sim' : 'Não'}`);
      }

      if (oldRole.mentionable !== newRole.mentionable) {
        changes.push(`📢 **Mencionável:** ${oldRole.mentionable ? 'Sim' : 'Não'} → ${newRole.mentionable ? 'Sim' : 'Não'}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newRole.guild.fetchAuditLogs({
        type: AuditLogEvent.RoleUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `🎭 **Cargo:** ${newRole.name} (${newRole.id})`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Cargo Atualizado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de cargo:', error);
    }
  },
};