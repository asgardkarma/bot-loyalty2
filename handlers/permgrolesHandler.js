/**
 * handlers/permgrolesHandler.js
 * Persiste em data/guilds/<guildId>.json → grolesPermissions[userId] via configManager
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
  return configManager.getGuildConfig(guildId)?.grolesPermissions || {};
}

function savePerms(guildId, userId, roleId) {
  const cfg = configManager.getGuildConfig(guildId);
  if (!cfg) return false;
  if (!cfg.grolesPermissions) cfg.grolesPermissions = {};
  if (roleId === null) delete cfg.grolesPermissions[userId];
  else cfg.grolesPermissions[userId] = roleId;
  return configManager.saveGuildConfig(guildId, cfg);
}

function buildPermgrolesUI(guild, targetUserId, page) {
  const perms = loadPerms(guild.id);
  const allRoles = guild.roles.cache
    .filter(r => r.id !== guild.id && !r.managed)
    .sort((a, b) => b.position - a.position)
    .map(r => r);

  const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE) || 1;
  const roles = allRoles.slice(page * ROLES_PER_PAGE, (page + 1) * ROLES_PER_PAGE);
  const currentMaxRoleId = perms[targetUserId];

  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**🔐 Configurar Permissões do Groles**\n\n` +
    `👤 **Usuário:** <@${targetUserId}>\n` +
    `📋 **Selecione até qual cargo esta pessoa pode gerenciar:**\n` +
    `ℹ️ Ela poderá adicionar/remover todos os cargos abaixo do selecionado.\n\n` +
    `📄 **Página ${page + 1} de ${totalPages}**`
  ));
  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  roles.forEach(r => {
    const isSelected = currentMaxRoleId === r.id;
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${r.id}> ${isSelected ? '✅ (Atual)' : ''}`))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`permgroles_select_${targetUserId}_${r.id}`)
            .setLabel(isSelected ? 'Selecionado' : 'Selecionar')
            .setStyle(isSelected ? ButtonStyle.Secondary : ButtonStyle.Primary)
            .setDisabled(isSelected)
        )
    );
  });

  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`permgroles_nav_${targetUserId}_${page - 1}`).setLabel('◀️ Anterior').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId(`permgroles_nav_${targetUserId}_${page + 1}`).setLabel('Próximo ▶️').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
    new ButtonBuilder().setCustomId(`permgroles_remove_${targetUserId}`).setLabel('🗑️ Remover Permissão').setStyle(ButtonStyle.Danger).setDisabled(!currentMaxRoleId)
  );

  return { components: [c, navRow], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

async function handle(interaction) {
  const { customId } = interaction;

  // ── permgroles_nav_<userId>_<page> ────────────────────────────────────────
  if (customId.startsWith('permgroles_nav_')) {
    if (!interaction.member.permissions.has('Administrator')) return interaction.reply(msg.needAdmin());
    const parts = customId.split('_');
    const targetUserId = parts[2];
    const page = parseInt(parts[3]);
    return interaction.update(buildPermgrolesUI(interaction.guild, targetUserId, page));
  }

  // ── permgroles_select_<userId>_<roleId> ───────────────────────────────────
  if (customId.startsWith('permgroles_select_')) {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());
    const parts = customId.split('_');
    const targetUserId = parts[2];
    const roleId = parts[3];
    const role = await interaction.guild.roles.fetch(roleId).catch(() => null);
    if (!role) return interaction.followUp(msg.permgrolesError());

    const ok = savePerms(interaction.guild.id, targetUserId, roleId);
    if (!ok) return interaction.followUp(msg.permgrolesError());

    await interaction.editReply(msg.permgrolesSetSuccess(targetUserId, roleId));
    await interaction.followUp(msg.permgrolesSet(targetUserId, roleId));
    return true;
  }

  // ── permgroles_remove_<userId> ────────────────────────────────────────────
  if (customId.startsWith('permgroles_remove_')) {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());
    const targetUserId = customId.split('_')[2];
    const ok = savePerms(interaction.guild.id, targetUserId, null);
    if (!ok) return interaction.followUp(msg.permgrolesError());

    await interaction.editReply(msg.permgrolesRemovedSuccess(targetUserId));
    await interaction.followUp(msg.permgrolesRemoved(targetUserId));
    return true;
  }

  return false;
}

module.exports = { handle };
