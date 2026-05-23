/**
 * handlers/permrolesHandler.js
 * Persiste em data/guilds/<guildId>.json → rolePermissions[roleId] via configManager
 */

const {
  ContainerBuilder, TextDisplayBuilder, SectionBuilder,
  ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize,
  MessageFlags, ActionRowBuilder,
} = require('discord.js');
const configManager = require('../utils/configManager');
const msg = require('../messages');

const ROLES_PER_PAGE = 6;

function loadConfig(guildId) {
  return configManager.getGuildConfig(guildId)?.rolePermissions || {};
}

function saveRolePerm(guildId, roleId, value) {
  const cfg = configManager.getGuildConfig(guildId);
  if (!cfg) return false;
  if (!cfg.rolePermissions) cfg.rolePermissions = {};
  if (value === null) delete cfg.rolePermissions[roleId];
  else cfg.rolePermissions[roleId] = value;
  return configManager.saveGuildConfig(guildId, cfg);
}

function buildPermrolesUI(guild, targetRoleId, page) {
  const config = loadConfig(guild.id);
  const allRoles = guild.roles.cache
    .filter(r => r.id !== guild.id && !r.managed)
    .sort((a, b) => b.position - a.position)
    .map(r => r);

  const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE) || 1;
  const roles = allRoles.slice(page * ROLES_PER_PAGE, (page + 1) * ROLES_PER_PAGE);
  const current = config[targetRoleId] || { minRole: null, maxRole: null };

  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**🔐 Configurar Permissões de Cargo**\n\n` +
    `🎭 **Cargo:** <@&${targetRoleId}>\n` +
    `📋 **Selecione o intervalo de cargos que este cargo pode gerenciar:**\n\n` +
    `**Configuração Atual:**\n` +
    `📌 **Cargo Mínimo:** ${current.minRole ? `<@&${current.minRole}>` : 'Nenhum'}\n` +
    `📌 **Cargo Máximo:** ${current.maxRole ? `<@&${current.maxRole}>` : 'Nenhum'}\n\n` +
    `📄 **Página ${page + 1} de ${totalPages}**`
  ));
  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  roles.forEach(r => {
    const isMin = current.minRole === r.id;
    const isMax = current.maxRole === r.id;
    let status = '';
    if (isMin && isMax) status = '📌 Min & Max';
    else if (isMin) status = '📌 Mínimo';
    else if (isMax) status = '📌 Máximo';

    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${r.id}> ${status}`))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`permroles_select_${targetRoleId}_${r.id}`)
            .setLabel('Selecionar')
            .setStyle(ButtonStyle.Secondary)
        )
    );
  });

  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`permroles_nav_${targetRoleId}_${page - 1}`).setLabel('◀️ Anterior').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId(`permroles_nav_${targetRoleId}_${page + 1}`).setLabel('Próximo ▶️').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
    new ButtonBuilder().setCustomId(`permroles_clear_${targetRoleId}`).setLabel('🗑️ Limpar').setStyle(ButtonStyle.Danger).setDisabled(!current.minRole && !current.maxRole)
  );

  return { components: [c, navRow], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

async function handle(interaction) {
  const { customId } = interaction;

  // ── permroles_nav_<roleId>_<page> ─────────────────────────────────────────
  if (customId.startsWith('permroles_nav_')) {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());
    const parts = customId.split('_');
    const targetRoleId = parts[2];
    const page = parseInt(parts[3]);
    return interaction.editReply(buildPermrolesUI(interaction.guild, targetRoleId, page));
  }

  // ── permroles_select_<roleId>_<selectedRoleId> ────────────────────────────
  if (customId.startsWith('permroles_select_')) {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());
    const parts = customId.split('_');
    const targetRoleId  = parts[2];
    const selectedRoleId = parts[3];

    const config = loadConfig(interaction.guild.id);
    const key = targetRoleId;
    if (!config[key]) config[key] = { minRole: null, maxRole: null };

    if (!config[key].minRole) {
      config[key].minRole = selectedRoleId;
    } else if (!config[key].maxRole) {
      config[key].maxRole = selectedRoleId;
    } else {
      config[key].minRole = selectedRoleId;
      config[key].maxRole = null;
    }

    const ok = saveRolePerm(interaction.guild.id, key, config[key]);
    if (!ok) return interaction.followUp(msg.permrolesError());
    await interaction.followUp(msg.permrolesUpdated(targetRoleId, config[key].minRole, config[key].maxRole));
    return true;
  }

  // ── permroles_clear_<roleId> ──────────────────────────────────────────────
  if (customId.startsWith('permroles_clear_')) {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());
    const targetRoleId = customId.split('_')[2];
    const ok = saveRolePerm(interaction.guild.id, targetRoleId, null);
    if (!ok) return interaction.followUp(msg.permrolesError());
    await interaction.followUp(msg.permrolesCleared(targetRoleId));
    return true;
  }

  return false;
}

module.exports = { handle };
