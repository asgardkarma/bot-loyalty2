const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, ActionRowBuilder } = require('discord.js');
const configManager = require('../utils/configManager');

const ROLES_PER_PAGE = 6;

module.exports = {
  name: 'permroles',
  description: 'Configurar permissões de cargos para o comando groles',
  async execute(message, args) {
    if (!message.member.permissions.has('Administrator')) {
      return message.reply({ content: '❌ Você precisa ser administrador para usar este comando!', allowedMentions: { parse: [] } });
    }

    const targetRole = message.mentions.roles.first();
    if (!targetRole) {
      return message.reply({ content: '❌ Você precisa mencionar um cargo!\n\n**Uso:** `!permroles @cargo`', allowedMentions: { parse: [] } });
    }

    const allRoles = message.guild.roles.cache
      .filter(r => r.id !== message.guild.id && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => r);

    const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE);
    const page = 0;
    const roles = allRoles.slice(0, ROLES_PER_PAGE);

    // Ler configuração atual do guild config
    const cfg = configManager.getGuildConfig(message.guild.id);
    const currentConfig = cfg?.rolePermissions?.[targetRole.id] || { minRole: null, maxRole: null };

    const container = new ContainerBuilder();
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**🔐 Configurar Permissões de Cargo**\n\n` +
      `🎭 **Cargo:** <@&${targetRole.id}>\n` +
      `📋 **Selecione o intervalo de cargos que este cargo pode gerenciar:**\n\n` +
      `**Configuração Atual:**\n` +
      `📌 **Cargo Mínimo:** ${currentConfig.minRole ? `<@&${currentConfig.minRole}>` : 'Nenhum'}\n` +
      `📌 **Cargo Máximo:** ${currentConfig.maxRole ? `<@&${currentConfig.maxRole}>` : 'Nenhum'}\n\n` +
      `ℹ️ Membros com este cargo poderão gerenciar todos os cargos entre o mínimo e o máximo.\n\n` +
      `📄 **Página ${page + 1} de ${totalPages}**`
    ));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    roles.forEach(r => {
      const isMin = currentConfig.minRole === r.id;
      const isMax = currentConfig.maxRole === r.id;
      let status = '';
      if (isMin && isMax) status = '📌 Min & Max';
      else if (isMin) status = '📌 Mínimo';
      else if (isMax) status = '📌 Máximo';

      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${r.id}> ${status}`))
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(`permroles_select_${targetRole.id}_${r.id}`)
              .setLabel('Selecionar')
              .setStyle(ButtonStyle.Secondary)
          )
      );
    });

    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const navRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`permroles_nav_${targetRole.id}_${page - 1}`).setLabel('◀️ Anterior').setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId(`permroles_nav_${targetRole.id}_${page + 1}`).setLabel('Próximo ▶️').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
      new ButtonBuilder().setCustomId(`permroles_clear_${targetRole.id}`).setLabel('🗑️ Limpar').setStyle(ButtonStyle.Danger).setDisabled(!currentConfig.minRole && !currentConfig.maxRole)
    );

    await message.reply({ components: [container, navRow], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });

    setTimeout(() => message.delete().catch(() => {}), 5000);
  },
};
