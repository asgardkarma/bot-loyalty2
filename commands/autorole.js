const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, ActionRowBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const CONFIG_FILE = path.join(__dirname, '../data/autorole_config.json');

// Carregar configuração
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Erro ao carregar config autorole:', err);
  }
  return { roles: [] };
}

// Salvar configuração
function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Erro ao salvar config autorole:', err);
  }
}

module.exports = {
  name: 'autorole',
  description: 'Configurar cargos automáticos para novos membros',
  async execute(message, args) {
    // Apenas administradores
    if (!message.member.permissions.has('Administrator')) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro:** Você precisa ser administrador para usar este comando!')
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    // Pegar todos os cargos (exceto @everyone e cargos gerenciados)
    const allRoles = message.guild.roles.cache
      .filter(role => role.id !== message.guild.id && !role.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => r);

    if (allRoles.length === 0) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro:** Nenhum cargo disponível!')
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    // Enviar primeira página
    await this.sendRolePage(message, allRoles, 0);
  },

  async sendRolePage(message, allRoles, page) {
    const ROLES_PER_PAGE = 6;
    const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE);
    const start = page * ROLES_PER_PAGE;
    const end = start + ROLES_PER_PAGE;
    const roles = allRoles.slice(start, end);

    // Carregar configuração atual
    const config = loadConfig();
    const activeRoles = new Set(config.roles || []);

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**🎭 Configurar Auto-Role**\n\n` +
        `📋 **Selecione os cargos que serão dados automaticamente:**\n` +
        `ℹ️ Novos membros receberão estes cargos ao entrar no servidor.\n\n` +
        `✅ **Ativos:** ${activeRoles.size} cargo(s)\n` +
        `📄 **Página ${page + 1} de ${totalPages}**`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
    );

    roles.forEach(r => {
      const isActive = activeRoles.has(r.id);
      
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `<@&${r.id}> ${isActive ? '✅' : ''}`
            )
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(`autorole_toggle_${r.id}`)
              .setLabel(isActive ? 'Remover' : 'Adicionar')
              .setStyle(isActive ? ButtonStyle.Danger : ButtonStyle.Success)
          )
      );
    });

    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
    );

    // Botões de navegação e limpar tudo
    const navigationRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`autorole_nav_${page - 1}`)
          .setLabel('◀️ Anterior')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === 0),
        new ButtonBuilder()
          .setCustomId(`autorole_nav_${page + 1}`)
          .setLabel('Próximo ▶️')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page >= totalPages - 1),
        new ButtonBuilder()
          .setCustomId('autorole_clear')
          .setLabel('🗑️ Limpar Tudo')
          .setStyle(ButtonStyle.Danger)
          .setDisabled(activeRoles.size === 0)
      );

    await message.reply({
      components: [container, navigationRow],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  },
};
