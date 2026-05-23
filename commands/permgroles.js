const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, ActionRowBuilder } = require('discord.js');
const configManager = require('../utils/configManager');

module.exports = {
  name: 'permgroles',
  description: 'Gerenciar permissões do comando groles',
  async execute(message, args) {
    if (!message.member.permissions.has('Administrator')) {
      const c = new ContainerBuilder();
      c.addTextDisplayComponents(new TextDisplayBuilder().setContent('❌ **Erro:** Você precisa ser administrador para usar este comando!'));
      return message.reply({ components: [c], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    }

    if (message.mentions.users.size === 0) {
      const c = new ContainerBuilder();
      c.addTextDisplayComponents(new TextDisplayBuilder().setContent('❌ **Erro:** Você precisa mencionar um usuário!\n\n**Uso:** `!permgroles @usuário`'));
      return message.reply({ components: [c], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    }

    const targetUser = message.mentions.users.first();
    const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      const c = new ContainerBuilder();
      c.addTextDisplayComponents(new TextDisplayBuilder().setContent('❌ **Erro:** Membro não encontrado!'));
      return message.reply({ components: [c], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    }

    const allRoles = message.guild.roles.cache
      .filter(r => r.id !== message.guild.id && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => r);

    if (allRoles.length === 0) {
      const c = new ContainerBuilder();
      c.addTextDisplayComponents(new TextDisplayBuilder().setContent('❌ **Erro:** Nenhum cargo disponível!'));
      return message.reply({ components: [c], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    }

    const ROLES_PER_PAGE = 6;
    const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE);
    const page = 0;
    const roles = allRoles.slice(0, ROLES_PER_PAGE);

    // Ler permissão atual do guild config
    const cfg = configManager.getGuildConfig(message.guild.id);
    const currentMaxRoleId = cfg?.grolesPermissions?.[targetUser.id];

    const container = new ContainerBuilder();
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**🔐 Configurar Permissões do Groles**\n\n` +
      `👤 **Usuário:** <@${targetUser.id}>\n` +
      `📋 **Selecione até qual cargo esta pessoa pode gerenciar:**\n` +
      `ℹ️ Ela poderá adicionar/remover todos os cargos abaixo do selecionado.\n\n` +
      `📄 **Página ${page + 1} de ${totalPages}**`
    ));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    roles.forEach(r => {
      const isSelected = currentMaxRoleId === r.id;
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${r.id}> ${isSelected ? '✅ (Atual)' : ''}`))
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(`permgroles_select_${targetUser.id}_${r.id}`)
              .setLabel(isSelected ? 'Selecionado' : 'Selecionar')
              .setStyle(isSelected ? ButtonStyle.Success : ButtonStyle.Primary)
              .setDisabled(isSelected)
          )
      );
    });

    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const navRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`permgroles_nav_${targetUser.id}_${page - 1}`).setLabel('◀️ Anterior').setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId(`permgroles_nav_${targetUser.id}_${page + 1}`).setLabel('Próximo ▶️').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
      new ButtonBuilder().setCustomId(`permgroles_remove_${targetUser.id}`).setLabel('🗑️ Remover Permissão').setStyle(ButtonStyle.Danger).setDisabled(!currentMaxRoleId)
    );

    await message.reply({ components: [container, navRow], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
  },
};
