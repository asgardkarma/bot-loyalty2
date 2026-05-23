/**
 * handlers/grolesHandler.js
 * Lê grolesPermissions e rolePermissions do guild config via configManager
 */

const {
  ContainerBuilder, TextDisplayBuilder, SectionBuilder,
  ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize,
  MessageFlags, ActionRowBuilder,
} = require('discord.js');
const configManager = require('../utils/configManager');
const msg = require('../messages');

const ROLES_PER_PAGE = 6;

function loadPerms(guildId) {
  const cfg = configManager.getGuildConfig(guildId);
  return cfg?.grolesPermissions || {};
}

function getMaxRoleId(guild, userId, isAdmin, guildId) {
  if (isAdmin) return null;
  const perms = loadPerms(guildId);
  return perms[userId] || null;
}

function filterRoles(guild, maxRoleId) {
  if (!maxRoleId) {
    return guild.roles.cache
      .filter(r => r.id !== guild.id && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => r);
  }
  const maxRole = guild.roles.cache.get(maxRoleId);
  return guild.roles.cache
    .filter(r => r.id !== guild.id && !r.managed && r.position < maxRole.position)
    .sort((a, b) => b.position - a.position)
    .map(r => r);
}

function buildGrolesUI(guild, member, userId, maxRoleId, filter, page) {
  const allRoles = filterRoles(guild, maxRoleId);

  let filteredRoles = allRoles;
  if (filter === 'available') filteredRoles = allRoles.filter(r => !member.roles.cache.has(r.id));
  else if (filter === 'removable') filteredRoles = allRoles.filter(r => member.roles.cache.has(r.id));

  const totalPages = Math.ceil(filteredRoles.length / ROLES_PER_PAGE) || 1;
  const roles = filteredRoles.slice(page * ROLES_PER_PAGE, (page + 1) * ROLES_PER_PAGE);

  const c = new ContainerBuilder();

  let header = `**Gestão de Cargos - ${guild.name}**\n\nOlá, <@${userId}>\n\nVocê está gerenciando: <@${member.id}>\n`;
  if (maxRoleId) header += `🔐 **Limite:** Cargos abaixo de <@&${maxRoleId}>`;
  else if (filteredRoles.length === 0) header += `Parece que você não tem nada para gerenciar`;

  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(header));
  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  if (roles.length === 0) {
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent('_Nenhum cargo encontrado neste filtro._'));
  } else {
    roles.forEach(r => {
      const hasR = member.roles.cache.has(r.id);
      c.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${r.id}> ${hasR ? '✅' : ''}`))
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(`groles_${member.id}_${r.id}`)
              .setLabel(hasR ? 'Remover' : 'Adicionar')
              .setStyle(hasR ? ButtonStyle.Danger : ButtonStyle.Secondary)
          )
      );
    });
  }

  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  [['available', 'Disponíveis'], ['removable', 'Removíveis'], ['all', 'Todos']].forEach(([f, label]) => {
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(label))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`groles_filter_${member.id}_${f}`)
            .setLabel('Selecionar')
            .setStyle(filter === f ? ButtonStyle.Primary : ButtonStyle.Secondary)
        )
    );
  });

  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`groles_filter_${member.id}_${filter}_${page - 1}`).setLabel('<').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId(`groles_page_${member.id}_${page}`).setLabel(`${page + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
    new ButtonBuilder().setCustomId(`groles_filter_${member.id}_${filter}_${page + 1}`).setLabel('>').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1 || totalPages === 0)
  );

  return { components: [c, navRow], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

async function handle(interaction) {
  const { customId } = interaction;

  // ── groles_filter_<memberId>_<filter>[_<page>] ────────────────────────────
  if (customId.startsWith('groles_filter_')) {
    await interaction.deferUpdate();
    const parts = customId.split('_');
    const memberId = parts[2];
    const filter   = parts[3];
    const page     = parts[4] !== undefined ? parseInt(parts[4]) : 0;

    const member = await interaction.guild.members.fetch(memberId).catch(() => null);
    if (!member) return interaction.followUp(msg.grolesNotFound());

    const isAdmin = interaction.member.permissions.has('Administrator');
    const maxRoleId = getMaxRoleId(interaction.guild, interaction.user.id, isAdmin, interaction.guild.id);
    if (!isAdmin && !maxRoleId) return interaction.followUp(msg.grolesNoPermission());

    return interaction.editReply(buildGrolesUI(interaction.guild, member, interaction.user.id, maxRoleId, filter, page));
  }

  // ── groles_<memberId>_<roleId> ────────────────────────────────────────────
  if (customId.startsWith('groles_') && !customId.startsWith('groles_page_')) {
    const parts = customId.split('_');
    const memberId = parts[1];
    const roleId   = parts[2];

    const member = await interaction.guild.members.fetch(memberId).catch(() => null);
    const role   = await interaction.guild.roles.fetch(roleId).catch(() => null);
    if (!member || !role) return interaction.reply(msg.grolesNotFound());

    const isAdmin = interaction.member.permissions.has('Administrator');
    const maxRoleId = getMaxRoleId(interaction.guild, interaction.user.id, isAdmin, interaction.guild.id);

    if (!isAdmin) {
      if (!maxRoleId) return interaction.reply(msg.grolesNoPermission());
      const maxRole = interaction.guild.roles.cache.get(maxRoleId);
      if (!maxRole || role.position >= maxRole.position) return interaction.reply(msg.grolesAboveLimit(maxRoleId));
    }

    const hasRole = member.roles.cache.has(roleId);
    if (hasRole) await member.roles.remove(roleId);
    else await member.roles.add(roleId);

    await interaction.reply(msg.grolesToggled(roleId, memberId, !hasRole));

    // Extrair página e filtro atuais para atualizar a mensagem
    let currentPage = 0;
    let currentFilter = 'all';
    const navRow = interaction.message.components[1];
    if (navRow?.components) {
      const pageBtn = navRow.components.find(c => c.customId?.includes('groles_page_'));
      if (pageBtn?.label) {
        const m = pageBtn.label.match(/(\d+)\/\d+/);
        if (m) currentPage = parseInt(m[1]) - 1;
      }
      const filterBtn = navRow.components.find(c => c.customId?.includes('groles_filter_'));
      if (filterBtn) {
        const fp = filterBtn.customId.split('_');
        currentFilter = fp[3] || 'all';
      }
    }

    return interaction.message.edit(buildGrolesUI(interaction.guild, member, interaction.user.id, maxRoleId, currentFilter, currentPage));
  }

  return false;
}

module.exports = { handle };
