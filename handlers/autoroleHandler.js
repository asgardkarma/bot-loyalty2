/**
 * handlers/autoroleHandler.js
 * Gerencia botões do comando !autorole (autorole_nav_, autorole_toggle_, autorole_clear)
 * Persiste em data/guilds/<guildId>.json → autorole.roles via configManager
 */

const {
  ContainerBuilder, TextDisplayBuilder, SectionBuilder,
  ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize,
  MessageFlags, ActionRowBuilder,
} = require('discord.js');
const configManager = require('../utils/configManager');
const msg = require('../messages');

const ROLES_PER_PAGE = 6;

function loadRoles(guildId) {
  const cfg = configManager.getGuildConfig(guildId);
  return cfg?.autorole?.roles || [];
}

function saveRoles(guildId, roles) {
  const cfg = configManager.getGuildConfig(guildId);
  if (!cfg) return false;
  if (!cfg.autorole) cfg.autorole = {};
  cfg.autorole.roles = roles;
  return configManager.saveGuildConfig(guildId, cfg);
}

function buildAutoroleUI(guild, roles, page) {
  const allRoles = guild.roles.cache
    .filter(r => r.id !== guild.id && !r.managed)
    .sort((a, b) => b.position - a.position)
    .map(r => r);

  const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE) || 1;
  const pageRoles = allRoles.slice(page * ROLES_PER_PAGE, (page + 1) * ROLES_PER_PAGE);
  const activeRoles = new Set(roles);

  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**🎭 Configurar Auto-Role**\n\n` +
    `📋 **Selecione os cargos que serão dados automaticamente:**\n` +
    `ℹ️ Novos membros receberão estes cargos ao entrar no servidor.\n\n` +
    `✅ **Ativos:** ${activeRoles.size} cargo(s)\n` +
    `📄 **Página ${page + 1} de ${totalPages}**`
  ));
  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  pageRoles.forEach(r => {
    const isActive = activeRoles.has(r.id);
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${r.id}> ${isActive ? '✅' : ''}`))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`autorole_toggle_${r.id}`)
            .setLabel(isActive ? 'Remover' : 'Adicionar')
            .setStyle(isActive ? ButtonStyle.Danger : ButtonStyle.Secondary)
        )
    );
  });

  c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`autorole_nav_${page - 1}`).setLabel('◀️ Anterior').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId(`autorole_nav_${page + 1}`).setLabel('Próximo ▶️').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
    new ButtonBuilder().setCustomId('autorole_clear').setLabel('🗑️ Limpar Tudo').setStyle(ButtonStyle.Danger).setDisabled(activeRoles.size === 0)
  );

  return { components: [c, navRow], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

async function handle(interaction) {
  const { customId } = interaction;

  // ── autorole_nav_<page> ───────────────────────────────────────────────────
  if (customId.startsWith('autorole_nav_')) {
    if (!interaction.member.permissions.has('Administrator')) return interaction.reply(msg.needAdmin());
    const page = parseInt(customId.split('_')[2]);
    const config = loadConfig();
    return interaction.update(buildAutoroleUI(interaction.guild, config, page));
  }

  // ── autorole_toggle_<roleId> ──────────────────────────────────────────────
  if (customId.startsWith('autorole_toggle_')) {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());

    const roleId = customId.split('_')[2];
    const role = await interaction.guild.roles.fetch(roleId).catch(() => null);
    if (!role) return interaction.followUp(msg.autoroleRoleNotFound());

    const config = loadConfig();
    const idx = config.roles.indexOf(roleId);
    const added = idx === -1;
    if (added) config.roles.push(roleId); else config.roles.splice(idx, 1);

    try { saveConfig(config); } catch (_) { return interaction.followUp(msg.autoroleError()); }

    await interaction.followUp(msg.autoroleToggled(roleId, added));

    // Extrair página atual do botão de página
    let currentPage = 0;
    const navRow = interaction.message.components[1];
    if (navRow?.components) {
      const pageBtn = navRow.components.find(c => c.customId?.includes('autorole_nav_'));
      if (pageBtn) {
        const p = parseInt(pageBtn.customId.split('_')[2]) - 1;
        if (!isNaN(p) && p >= 0) currentPage = p;
      }
    }

    return interaction.editReply(buildAutoroleUI(interaction.guild, config, currentPage));
  }

  // ── autorole_clear ────────────────────────────────────────────────────────
  if (customId === 'autorole_clear') {
    await interaction.deferUpdate();
    if (!interaction.member.permissions.has('Administrator')) return interaction.followUp(msg.needAdmin());
    try { saveConfig({ roles: [] }); } catch (_) { return interaction.followUp(msg.autoroleError()); }
    await interaction.editReply(msg.autoroleCleared());
    await interaction.followUp(msg.autoroleClearedConfirm());
    return true;
  }

  return false;
}

module.exports = { handle };
