/**
 * messages/index.js
 * Centraliza todas as mensagens que o bot envia.
 * Cada função retorna um objeto pronto para passar ao channel.send / interaction.reply.
 */

const {
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');

// ─── Helpers internos ─────────────────────────────────────────────────────────

function container(text) {
  return new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(text)
  );
}

const CV2 = MessageFlags.IsComponentsV2;
const EPHEMERAL = 64;

module.exports = {
  CV2,
  EPHEMERAL,

  // ── Setup ──────────────────────────────────────────────────────────────────

  setupWelcome(guildName, inviterId, guildId) {
    const c = container(
      `👋 Olá <@${inviterId}>! Obrigado por adicionar o **Seallz System** ao servidor **${guildName}**.\n\n` +
      `Vou configurar tudo automaticamente. Antes de começar, tenho uma pergunta:\n\n` +
      `**Deseja ativar o sistema de Tickets?**\n` +
      `> Cria canais e painéis de atendimento para os membros do servidor.`
    );
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`setup_tickets_yes_${guildId}`).setLabel('✅  Sim, quero Tickets').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`setup_tickets_no_${guildId}`).setLabel('❌  Não').setStyle(ButtonStyle.Secondary)
    );
    return { components: [c, row], flags: CV2, allowedMentions: { users: [inviterId] } };
  },

  setupAskSeparator(guildId) {
    const c = container(
      `✅ **Sistema de Tickets ativado!**\n\n` +
      `Agora, **envie o separador** que deseja usar nos nomes dos canais de log.\n\n` +
      `**Exemplos:**\n` +
      `> \`┃\`  →  📝 ┃ canais\n` +
      `> \`•\`  →  📝 • canais\n` +
      `> \`|\`  →  📝 | canais\n\n` +
      `Se não enviar nada e clicar em **Continuar**, será usado o padrão \`-\`\n` +
      `> \`-\`  →  📝-canais`
    );
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`setup_continue_${guildId}`).setLabel('▶️  Continuar').setStyle(ButtonStyle.Primary)
    );
    return { components: [c, row], flags: CV2 };
  },

  setupRunning() {
    return { components: [container('⏳ Configurando o servidor, aguarde...')], flags: CV2 };
  },

  setupComplete(guildName, sep, wantsTickets) {
    const ticketsStatus = wantsTickets ? '✅ Ativado' : '❌ Desativado';
    return {
      components: [container(
        `✅ **Configuração concluída para ${guildName}!**\n\n` +
        `**📋 Resumo:**\n` +
        `• 18 canais de log criados com separador \`${sep || '-'}\`\n` +
        `• Sistema de Tickets: ${ticketsStatus}\n\n` +
        `**🚀 Próximos passos:**\n` +
        `• Use \`!menu\` para ver todos os comandos\n` +
        `• Acesse o dashboard para configurar funcionalidades avançadas`
      )],
      flags: CV2,
      allowedMentions: { parse: [] },
    };
  },

  setupOnlyInviter() {
    return { content: '⚠️ Apenas quem adicionou o bot pode configurar o setup.', flags: EPHEMERAL };
  },

  // ── Menu ───────────────────────────────────────────────────────────────────

  menuHelp(prefix) {
    return {
      components: [container(
        `**📚 Ajuda do Sistema**\n\n` +
        `**Comandos Disponíveis:**\n` +
        `• \`${prefix}menu\` - Menu de configuração\n` +
        `• \`${prefix}autorole\` - Configurar auto-role\n` +
        `• \`${prefix}groles @membro\` - Gerenciar cargos\n` +
        `• \`${prefix}sendjoinus ID\` - Enviar painel Join Us\n` +
        `• \`${prefix}clear [quantidade]\` - Limpar mensagens\n` +
        `• \`${prefix}ping\` - Verificar latência\n` +
        `• \`${prefix}status\` - Status do bot`
      )],
      flags: CV2 | EPHEMERAL,
      allowedMentions: { parse: [] },
    };
  },

  menuDashboard(url) {
    return {
      components: [container(
        `**🌐 Dashboard Web**\n\n` +
        `Acesse o dashboard em:\n\`${url}\`\n\n` +
        `No dashboard você pode configurar:\n` +
        `• Todas as funcionalidades do bot\n` +
        `• Sistema de logs (18 tipos)\n` +
        `• Segurança completa\n` +
        `• Tickets e muito mais!`
      )],
      flags: CV2 | EPHEMERAL,
      allowedMentions: { parse: [] },
    };
  },

  menuMain(guildName, userId) {
    const categories = [
      { id: 'geral',       icon: '📊', name: 'Geral',        desc: 'Perfil do bot e logs' },
      { id: 'seguranca',   icon: '🛡️', name: 'Segurança',    desc: 'Anti-raid, anti-spam, warns' },
      { id: 'servidor',    icon: '⚙️', name: 'Servidor',     desc: 'Auto-role, boas-vindas, captcha' },
      { id: 'tickets',     icon: '🎫', name: 'Tickets',      desc: 'Sistema de tickets' },
      { id: 'comunidade',  icon: '👥', name: 'Comunidade',   desc: 'Sugestões, verificação' },
      { id: 'vip',         icon: '💎', name: 'VIP & Economia', desc: 'Sistema VIP e moedas' },
      { id: 'ferramentas', icon: '🔧', name: 'Ferramentas',  desc: 'Embed maker e mais' },
    ];
    const c = new ContainerBuilder();
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**⚙️ Menu de Configuração - ${guildName}**\n\nOlá, <@${userId}>!\n\nSelecione uma categoria abaixo para configurar:`
    ));
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    categories.forEach(cat => {
      c.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${cat.icon} **${cat.name}**\n${cat.desc}`))
          .setButtonAccessory(new ButtonBuilder().setCustomId(`menu_${cat.id}`).setLabel('Configurar').setStyle(ButtonStyle.Secondary))
      );
    });
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    const helpRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('menu_help').setLabel('📚 Ajuda').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('menu_dashboard').setLabel('🌐 Dashboard Web').setStyle(ButtonStyle.Primary)
    );
    return { components: [c, helpRow], flags: CV2, allowedMentions: { parse: [] } };
  },

  menuSubmenu(category, submenus) {
    const submenu = submenus[category];
    if (!submenu) return null;
    const c = new ContainerBuilder();
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**${submenu.title}**\n\nSelecione uma opção para configurar:\n\n💡 **Dica:** Use o dashboard web para uma experiência completa!`
    ));
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    submenu.options.forEach(opt => {
      c.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${opt.name}**\n${opt.desc}`))
          .setButtonAccessory(new ButtonBuilder().setCustomId(`config_${category}_${opt.id}`).setLabel('Configurar').setStyle(ButtonStyle.Secondary))
      );
    });
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    const backRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('menu_back').setLabel('◀️ Voltar').setStyle(ButtonStyle.Secondary)
    );
    return { components: [c, backRow], flags: CV2, allowedMentions: { parse: [] } };
  },

  menuConfigRedirect(url) {
    return {
      components: [container(
        `**⚙️ Configuração**\n\nPara configurar esta funcionalidade, acesse o dashboard web:\n\n🌐 \`${url}\`\n\nLá você terá acesso a todas as opções de configuração com uma interface visual completa!`
      )],
      flags: CV2 | EPHEMERAL,
      allowedMentions: { parse: [] },
    };
  },

  // ── Tickets ────────────────────────────────────────────────────────────────

  ticketNotConfigured() {
    return { content: '❌ Sistema de tickets não configurado!', flags: EPHEMERAL };
  },

  ticketPanelNotFound() {
    return { content: '❌ Painel não encontrado!', flags: EPHEMERAL };
  },

  ticketAskReason() {
    return { content: '📝 Por favor, forneça um motivo para fechar o ticket:\n\nDigite o motivo no chat e ele será registrado.', flags: EPHEMERAL };
  },

  ticketCloseTimeout() {
    return { content: '❌ Tempo esgotado! Ticket não foi fechado.', flags: EPHEMERAL };
  },

  // ── Join Us ────────────────────────────────────────────────────────────────

  joinusCategoryNotFound() {
    return { content: '❌ Categoria de tickets não encontrada!', flags: EPHEMERAL };
  },

  joinusAlreadyOpen(channel) {
    return { content: `❌ Você já tem um ticket aberto: ${channel}`, flags: EPHEMERAL };
  },

  joinusCreated(channel) {
    return { content: `✅ Ticket criado com sucesso! ${channel}`, flags: EPHEMERAL };
  },

  joinusError() {
    return { content: '❌ Erro ao criar ticket! Verifique as permissões do bot.', flags: EPHEMERAL };
  },

  joinusTicketOpen(userId) {
    const c = new ContainerBuilder();
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**🎫 Ticket Join Us**\n\n` +
      `👤 **Usuário:** <@${userId}>\n` +
      `📅 **Criado em:** <t:${Math.floor(Date.now() / 1000)}:F>\n\n` +
      `Olá! Bem-vindo ao seu ticket privado.\n\n` +
      `**Por favor, escolha o assunto do seu ticket:**`
    ));
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    return c;
  },

  joinusSubjectButtons(channelId) {
    const { SectionBuilder } = require('discord.js');
    const c = new ContainerBuilder();
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent('🔄 Migração para o servidor'))
        .setButtonAccessory(new ButtonBuilder().setCustomId(`ticket_subject_${channelId}_migracao`).setLabel('Migração').setStyle(ButtonStyle.Secondary))
    );
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent('👥 Recrutamento/Parcerias'))
        .setButtonAccessory(new ButtonBuilder().setCustomId(`ticket_subject_${channelId}_recrutamento`).setLabel('Recrutamento').setStyle(ButtonStyle.Secondary))
    );
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent('Fechar Ticket'))
        .setButtonAccessory(new ButtonBuilder().setCustomId(`close_ticket_${channelId}`).setLabel('🗑️ Fechar').setStyle(ButtonStyle.Danger))
    );
    return c;
  },

  joinusSubjectChosen(userId, subject, channelId, newName) {
    const { SectionBuilder } = require('discord.js');
    const subjectText = subject === 'migracao' ? '🔄 Migração' : '👥 Recrutamento';
    const desc = subject === 'migracao'
      ? 'Você escolheu **Migração**. Um administrador irá ajudá-lo com o processo de migração para o servidor.'
      : 'Você escolheu **Recrutamento**. Um administrador irá discutir oportunidades de recrutamento e parcerias.';
    const c = new ContainerBuilder();
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**🎫 Ticket Join Us - ${subjectText}**\n\n` +
      `👤 **Usuário:** <@${userId}>\n` +
      `📋 **Assunto:** ${subjectText}\n` +
      `📅 **Criado em:** <t:${Math.floor(Date.now() / 1000)}:F>\n\n` +
      `${desc}\n\nUm administrador estará com você em breve.`
    ));
    c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent('Fechar Ticket'))
        .setButtonAccessory(new ButtonBuilder().setCustomId(`close_ticket_${channelId}`).setLabel('🗑️ Fechar').setStyle(ButtonStyle.Danger))
    );
    return { components: [c], flags: CV2 };
  },

  joinusSubjectConfirm(subjectText, newName) {
    return {
      components: [container(`✅ **Assunto definido como ${subjectText}**\n\nO canal foi renomeado para \`${newName}\` e um administrador foi notificado.`)],
      flags: CV2,
      allowedMentions: { parse: [] },
    };
  },

  joinusSubjectError() {
    return { content: '❌ Erro ao definir assunto do ticket!', flags: EPHEMERAL };
  },

  ticketChannelNotFound() {
    return { content: '❌ Canal não encontrado!', flags: EPHEMERAL };
  },

  ticketNoPermission() {
    return { content: '❌ Você não pode fechar este ticket!', flags: EPHEMERAL };
  },

  ticketClosing() {
    return { content: '🗑️ Fechando ticket em 5 segundos...', flags: EPHEMERAL };
  },

  // ── Autorole ───────────────────────────────────────────────────────────────

  autoroleNeedAdmin() {
    return { content: '❌ Você precisa ser administrador!', ephemeral: true };
  },

  autoroleToggled(roleId, added) {
    return {
      content: added ? `✅ Cargo <@&${roleId}> adicionado ao auto-role!` : `✅ Cargo <@&${roleId}> removido do auto-role!`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  autoroleCleared() {
    return {
      components: [container('✅ **Todos os cargos foram removidos do auto-role!**\n\nNovos membros não receberão cargos automaticamente.')],
      flags: CV2,
      allowedMentions: { parse: [] },
    };
  },

  autoroleClearedConfirm() {
    return { content: '✅ Configuração limpa com sucesso!', ephemeral: true };
  },

  autoroleRoleNotFound() {
    return { content: '❌ Cargo não encontrado!', ephemeral: true };
  },

  autoroleError() {
    return { content: '❌ Erro ao salvar configuração!', ephemeral: true };
  },

  // ── Permgroles ─────────────────────────────────────────────────────────────

  permgrolesSet(targetUserId, roleId) {
    return {
      content: `✅ Permissão configurada! <@${targetUserId}> agora pode gerenciar cargos abaixo de <@&${roleId}>.`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  permgrolesSetSuccess(targetUserId, roleId) {
    return {
      components: [container(`✅ **Permissão configurada com sucesso!**\n\n👤 <@${targetUserId}> pode gerenciar cargos abaixo de <@&${roleId}>.`)],
      flags: CV2,
      allowedMentions: { parse: [] },
    };
  },

  permgrolesRemoved(targetUserId) {
    return {
      content: `✅ Permissão removida! <@${targetUserId}> não pode mais usar o comando groles.`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  permgrolesRemovedSuccess(targetUserId) {
    return {
      components: [container(`✅ **Permissão removida com sucesso!**\n\n👤 <@${targetUserId}> não pode mais usar o comando groles.`)],
      flags: CV2,
      allowedMentions: { parse: [] },
    };
  },

  permgrolesError() {
    return { content: '❌ Erro ao salvar permissões!', ephemeral: true };
  },

  // ── Permroles ──────────────────────────────────────────────────────────────

  permrolesUpdated(targetRoleId, minRole, maxRole) {
    return {
      content: `✅ Configuração atualizada! <@&${targetRoleId}> agora pode gerenciar cargos entre <@&${minRole}> e <@&${maxRole || minRole}>.`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  permrolesCleared(targetRoleId) {
    return {
      content: `✅ Permissões de <@&${targetRoleId}> foram removidas!`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  permrolesError() {
    return { content: '❌ Erro ao salvar configuração!', ephemeral: true };
  },

  // ── Groles ─────────────────────────────────────────────────────────────────

  grolesNoPermission() {
    return { content: '❌ Você não tem permissão para usar este botão!', ephemeral: true };
  },

  grolesAboveLimit(maxRoleId) {
    return {
      content: `❌ Você só pode gerenciar cargos abaixo de <@&${maxRoleId}>!`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  grolesToggled(roleId, memberId, added) {
    return {
      content: added
        ? `✅ Cargo <@&${roleId}> adicionado a <@${memberId}>!`
        : `✅ Cargo <@&${roleId}> removido de <@${memberId}>!`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    };
  },

  grolesNotFound() {
    return { content: '❌ Membro ou cargo não encontrado!', ephemeral: true };
  },

  // ── Erros genéricos ────────────────────────────────────────────────────────

  genericError() {
    return { content: '❌ Ocorreu um erro ao processar esta ação!', ephemeral: true };
  },

  needAdmin() {
    return { content: '❌ Você precisa ser administrador!', ephemeral: true };
  },
};
