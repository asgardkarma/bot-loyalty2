const { 
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  ButtonBuilder,
  ButtonStyle,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
  ActionRowBuilder
} = require('discord.js');

const configManager = require('../utils/configManager');

const ROLES_PER_PAGE = 6;

// Verificar se usuário tem permissão — lê de guildConfig.grolesPermissions e guildConfig.rolePermissions
function hasPermission(guildId, userId, member) {
  if (member.permissions.has(PermissionFlagsBits.Administrator)) {
    return { allowed: true, minRole: null, maxRole: null, type: 'admin' };
  }

  const cfg = configManager.getGuildConfig(guildId);

  // Permissão individual (!permgroles)
  const maxRoleId = cfg?.grolesPermissions?.[userId];
  if (maxRoleId) {
    return { allowed: true, minRole: null, maxRole: maxRoleId, type: 'user' };
  }

  // Permissão por cargo (!permroles)
  const rolePerms = cfg?.rolePermissions || {};
  for (const [roleId, config] of Object.entries(rolePerms)) {
    if (member.roles.cache.has(roleId)) {
      return {
        allowed: true,
        minRole: config.minRole,
        maxRole: config.maxRole || config.minRole,
        type: 'role',
      };
    }
  }

  return { allowed: false, minRole: null, maxRole: null, type: 'none' };
}

// Filtrar cargos permitidos baseado na hierarquia
function getAllowedRoles(guild, permission) {
  if (permission.type === 'admin') {
    // Admin tem acesso a todos
    return guild.roles.cache
      .filter(role => role.id !== guild.id && !role.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => r);
  }

  if (permission.type === 'user') {
    // Sistema antigo - apenas cargos abaixo do maxRole
    const maxRole = guild.roles.cache.get(permission.maxRole);
    if (!maxRole) return [];

    return guild.roles.cache
      .filter(role => 
        role.id !== guild.id && 
        !role.managed && 
        role.position < maxRole.position
      )
      .sort((a, b) => b.position - a.position)
      .map(r => r);
  }

  if (permission.type === 'role') {
    // Sistema novo - cargos entre minRole e maxRole
    const minRole = guild.roles.cache.get(permission.minRole);
    const maxRole = guild.roles.cache.get(permission.maxRole);
    
    if (!minRole || !maxRole) return [];

    const minPosition = Math.min(minRole.position, maxRole.position);
    const maxPosition = Math.max(minRole.position, maxRole.position);

    return guild.roles.cache
      .filter(role => 
        role.id !== guild.id && 
        !role.managed && 
        role.position >= minPosition &&
        role.position <= maxPosition
      )
      .sort((a, b) => b.position - a.position)
      .map(r => r);
  }

  return [];
}

module.exports = {
  name: 'groles',
  description: 'Adiciona cargos a um membro',
  async execute(message, args) {
    // Verificar permissão
    const permission = hasPermission(message.guild.id, message.author.id, message.member);
    
    if (!permission.allowed) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Você não tem permissão para usar este comando!\n\n' +
          'Peça a um administrador para usar `!permgroles @você` e configurar suas permissões.'
        )
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    // Verificar se mencionou um usuário
    const member = message.mentions.members.first();
    if (!member) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Você precisa mencionar um membro!\n\n' +
          '**Uso:** `!groles @membro`'
        )
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    // Pegar cargos permitidos baseado na permissão
    const allowedRoles = getAllowedRoles(message.guild, permission);

    if (allowedRoles.length === 0) {
      const container = new ContainerBuilder();
      let errorMsg = '❌ **Erro:** Não há cargos disponíveis para você gerenciar!\n\n';
      
      if (permission.type === 'user') {
        errorMsg += `Você só pode gerenciar cargos abaixo de <@&${permission.maxRole}>.`;
      } else if (permission.type === 'role') {
        errorMsg += `Você só pode gerenciar cargos entre <@&${permission.minRole}> e <@&${permission.maxRole}>.`;
      } else {
        errorMsg += 'Nenhum cargo disponível no servidor.';
      }
      
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(errorMsg)
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    // Enviar primeira página
    await this.sendRolePage(message, member, allowedRoles, 0, permission);
  },

  async sendRolePage(message, member, allRoles, page, permission) {
    const totalPages = Math.ceil(allRoles.length / ROLES_PER_PAGE);
    const start = page * ROLES_PER_PAGE;
    const end = start + ROLES_PER_PAGE;
    const roles = allRoles.slice(start, end);

    // Criar container com Components V2
    const container = new ContainerBuilder();

    // Header com nome do servidor
    let headerText = `**Gestão de Cargos - ${message.guild.name}**\n\n`;
    headerText += `Olá, <@${message.author.id}>\n\n`;
    headerText += `Você está gerenciando: <@${member.id}>\n`;
    
    if (permission.type === 'user') {
      headerText += `🔐 **Limite:** Cargos abaixo de <@&${permission.maxRole}>`;
    } else if (permission.type === 'role') {
      headerText += `🔐 **Limite:** Cargos entre <@&${permission.minRole}> e <@&${permission.maxRole}>`;
    } else if (allRoles.length === 0) {
      headerText += `Parece que você não tem nada para gerenciar`;
    }

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(headerText)
    );

    // Adicionar separador
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
    );

    // Adicionar seções com botões para cada cargo
    roles.forEach(role => {
      const hasRole = member.roles.cache.has(role.id);
      
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `<@&${role.id}> ${hasRole ? '✅' : ''}`
            )
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(`groles_${member.id}_${role.id}`)
              .setLabel(hasRole ? 'Remover' : 'Adicionar')
              .setStyle(hasRole ? ButtonStyle.Danger : ButtonStyle.Secondary) // Cinza para adicionar
          )
      );
    });

    // Adicionar separador antes dos botões de filtro
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
    );

    // Adicionar botões de filtro como seções com texto
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('Disponíveis')
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`groles_filter_${member.id}_available`)
            .setLabel('Selecionar')
            .setStyle(ButtonStyle.Secondary) // Cinza
        )
    );

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('Removíveis')
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`groles_filter_${member.id}_removable`)
            .setLabel('Selecionar')
            .setStyle(ButtonStyle.Secondary)
        )
    );

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('Todos')
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`groles_filter_${member.id}_all`)
            .setLabel('Selecionar')
            .setStyle(ButtonStyle.Secondary)
        )
    );

    // Adicionar separador antes da imagem final
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
    );

    // Botões de navegação (fora do container)
    const navigationRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`groles_filter_${member.id}_all_${page - 1}`)
          .setLabel('<')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === 0),
        new ButtonBuilder()
          .setCustomId(`groles_page_${member.id}_${page}`)
          .setLabel(`${page + 1}/${totalPages}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId(`groles_filter_${member.id}_all_${page + 1}`)
          .setLabel('>')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page >= totalPages - 1)
      );

    // Enviar mensagem
    await message.reply({
      components: [container, navigationRow],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  },
};
