const { 
  ContainerBuilder,
  TextDisplayBuilder,
  SectionBuilder,
  ButtonBuilder,
  ButtonStyle,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
  PermissionFlagsBits
} = require('discord.js');
const configManager = require('../utils/configManager');
const fs = require('fs');
const path = require('path');

module.exports = {
  name: 'menu',
  description: 'Menu interativo completo para configurar o servidor',
  async execute(message, args) {
    try {
      // Verificar permissão
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        const errorContainer = new ContainerBuilder();
        errorContainer.addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ Você precisa ser **Administrador** para usar este comando!')
        );
        return message.channel.send({
          components: [errorContainer],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        });
      }

      const container = new ContainerBuilder();

      // Header
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**⚙️ Menu de Configuração - ${message.guild.name}**\n\n` +
          `Olá, <@${message.author.id}>!\n\n` +
          `Selecione uma categoria abaixo para configurar:`
        )
      );

      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      );

      // Categorias principais
      const categories = [
        { id: 'geral', icon: '📊', name: 'Geral', desc: 'Perfil do bot e logs' },
        { id: 'seguranca', icon: '🛡️', name: 'Segurança', desc: 'Anti-raid, anti-spam, warns' },
        { id: 'servidor', icon: '⚙️', name: 'Servidor', desc: 'Auto-role, boas-vindas, captcha' },
        { id: 'tickets', icon: '🎫', name: 'Tickets', desc: 'Sistema de tickets' },
        { id: 'comunidade', icon: '👥', name: 'Comunidade', desc: 'Sugestões, verificação' },
        { id: 'vip', icon: '💎', name: 'VIP & Economia', desc: 'Sistema VIP e moedas' },
        { id: 'ferramentas', icon: '🔧', name: 'Ferramentas', desc: 'Embed maker e mais' }
      ];

      categories.forEach(cat => {
        container.addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`${cat.icon} **${cat.name}**\n${cat.desc}`)
            )
            .setButtonAccessory(
              new ButtonBuilder()
                .setCustomId(`menu_${cat.id}`)
                .setLabel('Configurar')
                .setStyle(ButtonStyle.Secondary)
            )
        );
      });

      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      );

      // Estatísticas
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**📊 Estatísticas:**\n` +
          `👥 Membros: ${message.guild.memberCount} | ` +
          `📝 Canais: ${message.guild.channels.cache.size} | ` +
          `🎭 Cargos: ${message.guild.roles.cache.size}`
        )
      );

      await message.channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

    } catch (error) {
      console.error('Erro ao exibir menu:', error);
      
      const errorContainer = new ContainerBuilder();
      errorContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro**\nOcorreu um erro ao exibir o menu!')
      );

      await message.channel.send({
        components: [errorContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }
  },
};
