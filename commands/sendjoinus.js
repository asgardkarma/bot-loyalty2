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
  ActionRowBuilder,
  ChannelType,
  OverwriteType
} = require('discord.js');

module.exports = {
  name: 'sendjoinus',
  description: 'Envia painel Join Us com sistema de tickets privados',
  async execute(message, args) {
    // Verificar se é administrador
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro:** Apenas administradores podem usar este comando!')
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    // Verificar se foi fornecido ID da categoria
    if (args.length < 1) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Você precisa fornecer o ID da categoria de tickets!\n\n' +
          '**Uso:** `!sendjoinus ID_DA_CATEGORIA`\n\n' +
          '**Como obter o ID:**\n' +
          '1. Ative o Modo Desenvolvedor no Discord\n' +
          '2. Clique com botão direito na categoria\n' +
          '3. Copie o ID\n\n' +
          '**Exemplo:** `!sendjoinus 1234567890123456789`'
        )
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    const categoryId = args[0];
    
    // Verificar se a categoria existe
    const category = message.guild.channels.cache.get(categoryId);
    if (!category || category.type !== ChannelType.GuildCategory) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Categoria não encontrada!\n\n' +
          'Verifique se:\n' +
          '• O ID está correto\n' +
          '• A categoria existe no servidor\n' +
          '• O bot tem acesso à categoria'
        )
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    try {
      // Criar container do painel Join Us
      const joinUsContainer = new ContainerBuilder();
      
      // Título
      joinUsContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('**## Join Us - NEW®**')
      );

      // Separador
      joinUsContainer.addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      );

      // Descrição com botão
      joinUsContainer.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              'Quer colar com a gente? escolhe migração ou recrutamento, entra pro server e faz acontecer, aqui é ação, não promessa.'
            )
          )
          .setButtonAccessory(
            new ButtonBuilder()
              .setCustomId(`joinus_ticket_${categoryId}`)
              .setLabel('Click')
              .setStyle(ButtonStyle.Secondary) // Cinza
          )
      );

      // Separador
      joinUsContainer.addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      );

      // Enviar painel
      await message.channel.send({
        components: [joinUsContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });

      // Confirmar criação
      const confirmContainer = new ContainerBuilder();
      confirmContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `✅ **Painel Join Us enviado com sucesso!**\n\n` +
          `📂 **Categoria:** ${category.name}\n` +
          `🎫 **Tickets serão criados em:** <#${categoryId}>\n` +
          `🔒 **Visibilidade:** Apenas admins + usuário`
        )
      );

      await message.reply({
        components: [confirmContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });

      // Deletar comando original após 5 segundos
      setTimeout(async () => {
        try {
          await message.delete();
        } catch (error) {
          // Ignorar erro se não conseguir deletar
        }
      }, 5000);

    } catch (error) {
      console.error('Erro ao criar painel Join Us:', error);
      
      const errorContainer = new ContainerBuilder();
      errorContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Não foi possível criar o painel!\n\n' +
          'Verifique se o bot tem as permissões necessárias.'
        )
      );

      await message.reply({
        components: [errorContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }
  },
};