const { Events, AuditLogEvent } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

// Módulos de segurança
const antiRaid = require('./security/antiRaid');
const antiBot = require('./security/antiBot');
const antiFake = require('./security/antiFake');
const blacklist = require('./security/blacklist');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    const guildId = member.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    // ============================================================
    // VERIFICAÇÕES DE SEGURANÇA
    // ============================================================
    
    // 1. Verificar blacklist
    if (blacklist.isBlacklisted(member.id)) {
      await blacklist.handleBlacklistedUser(member);
      return; // Não registrar log se foi blacklisted
    }
    
    // 2. Verificar anti-raid
    if (antiRaid.checkRaid(member.guild.id)) {
      // Raid detectado - pode implementar ações aqui
      console.log(`🚨 RAID: Membro ${member.user.tag} entrou durante raid`);
    }
    
    // 3. Verificar anti-bot
    if (member.user.bot) {
      await antiBot.handleBot(member);
      // Se foi removido, não continuar
      if (!member.guild.members.cache.has(member.id)) return;
    }
    
    // 4. Verificar anti-fake
    await antiFake.handleNewMember(member);
    // Se foi removido, não continuar
    if (!member.guild.members.cache.has(member.id)) return;

    // ============================================================
    // LOG DE ENTRADA
    // ============================================================

    const logChannel = member.guild.channels.cache.get(configManager.getLogChannel(guildId, 'membersUpdate'));
    if (!logChannel) return;

    try {
      const accountAge = Math.floor((Date.now() - member.user.createdTimestamp) / (1000 * 60 * 60 * 24));

      const description = [
        `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
        `🆔 **ID:** ${member.id}`,
        `📅 **Conta criada:** ${LoggerUtil.formatTimestamp(member.user.createdAt)} (${accountAge} dias)`,
        `🕐 **Entrou em:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✅ Membro Entrou',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar entrada de membro:', error);
    }
  },
};

module.exports.memberRemove = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    const guildId = member.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = member.guild.channels.cache.get(configManager.getLogChannel(guildId, 'membersUpdate'));
    if (!logChannel) return;

    try {
      const roles = member.roles.cache
        .filter(role => role.id !== member.guild.id)
        .map(role => role.name)
        .join(', ') || 'Nenhum';

      const description = [
        `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
        `🆔 **ID:** ${member.id}`,
        `🎭 **Cargos:** ${roles}`,
        `🕐 **Saiu em:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '❌ Membro Saiu',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar saída de membro:', error);
    }
  },
};

module.exports.memberUpdate = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    const guildId = newMember.guild.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;

    const logChannel = newMember.guild.channels.cache.get(configManager.getLogChannel(guildId, 'membersUpdate'));
    if (!logChannel) return;

    try {
      const changes = [];
      
      if (oldMember.nickname !== newMember.nickname) {
        changes.push(`📝 **Apelido:** ${oldMember.nickname || 'Nenhum'} → ${newMember.nickname || 'Nenhum'}`);
      }

      const addedRoles = newMember.roles.cache.filter(role => !oldMember.roles.cache.has(role.id));
      const removedRoles = oldMember.roles.cache.filter(role => !newMember.roles.cache.has(role.id));

      if (addedRoles.size > 0) {
        changes.push(`➕ **Cargos adicionados:** ${addedRoles.map(r => r.name).join(', ')}`);
      }

      if (removedRoles.size > 0) {
        changes.push(`➖ **Cargos removidos:** ${removedRoles.map(r => r.name).join(', ')}`);
      }

      if (changes.length === 0) return;

      const auditLogs = await newMember.guild.fetchAuditLogs({
        type: AuditLogEvent.MemberUpdate,
        limit: 1,
      });

      const log = auditLogs.entries.first();
      const executor = log?.executor;

      const description = [
        `👤 **Membro:** ${LoggerUtil.formatUserMention(newMember.id)} (${newMember.user.tag})`,
        `👤 **Modificado por:** ${executor ? LoggerUtil.formatUserMention(executor.id) : 'Desconhecido'}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        '',
        '**Alterações:**',
        ...changes,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🔄 Membro Atualizado',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar atualização de membro:', error);
    }
  },
};
