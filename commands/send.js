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

module.exports = {
  name: 'send',
  description: 'Envia uma mensagem personalizada em Components V2 para um canal',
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

    // Verificar argumentos
    if (args.length < 2) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Uso incorreto!\n\n' +
          '**Uso:** `!send #canal "título" "descrição" [url_imagem]`\n\n' +
          '**Exemplos:**\n' +
          '• `!send #geral "📢 Aviso" "Texto simples"`\n' +
          '• `!send #anuncios "🎉 Novidade" "Primeira parte -separador Segunda parte"`\n' +
          '• `!send #regras "📋 Regras" "Texto -imagem https://exemplo.com/img.png -separador Mais texto"`\n\n' +
          '**Recursos Especiais:**\n' +
          '• **`-separador`** - Cria uma linha divisória\n' +
          '• **`-imagem URL`** - Insere imagem em qualquer posição\n' +
          '• Use emojis no título para destacar\n' +
          '• Título e descrição devem estar entre aspas\n\n' +
          '**Exemplo Completo:**\n' +
          '`!send #canal "Título" "Texto 1 -imagem https://img.com/1.png -separador Texto 2 -separador Texto 3 -imagem https://img.com/2.png"`'
        )
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    // Extrair canal mencionado
    const channelMention = args[0];
    const channel = message.mentions.channels.first() || 
                   message.guild.channels.cache.get(channelMention.replace(/[<>#]/g, ''));

    if (!channel) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro:** Canal não encontrado! Mencione um canal válido.')
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    // Verificar se o bot pode enviar mensagens no canal
    if (!channel.permissionsFor(message.guild.members.me).has(['SendMessages', 'ViewChannel'])) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`❌ **Erro:** Não tenho permissão para enviar mensagens em ${channel}!`)
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    // Extrair título, descrição e imagem
    const restArgs = args.slice(1).join(' ');
    const matches = restArgs.match(/"([^"]+)"/g);
    
    if (!matches || matches.length < 2) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Título e descrição devem estar entre aspas!\n\n' +
          '**Exemplo:** `!send #canal "Meu Título" "Minha descrição"`'
        )
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });
    }

    const title = matches[0].replace(/"/g, '');
    const description = matches[1].replace(/"/g, '');
    
    // Verificar se há URL de imagem nos argumentos (método antigo, apenas se não há -imagem no texto)
    const hasInlineImages = description.includes('-imagem');
    const imageUrl = !hasInlineImages ? args.find(arg => arg.startsWith('http')) : null;

    try {
      // Criar container da mensagem personalizada
      const customContainer = new ContainerBuilder();
      
      // Processar descrição com separadores e imagens personalizadas
      const parts = description.split('-separador');
      
      for (let i = 0; i < parts.length; i++) {
        let part = parts[i].trim();
        if (part) {
          // Verificar se há imagem nesta parte
          const imageMatch = part.match(/-imagem\s+(https?:\/\/[^\s]+)/);
          let partText = part;
          let partImage = null;
          
          if (imageMatch) {
            partImage = imageMatch[1];
            partText = part.replace(/-imagem\s+https?:\/\/[^\s]+/, '').trim();
          }
          
          // Adicionar texto se houver
          if (partText) {
            if (i === 0) {
              // Primeira parte com título
              customContainer.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**${title}**\n${partText}`)
              );
            } else {
              // Partes seguintes sem título
              customContainer.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(partText)
              );
            }
          } else if (i === 0) {
            // Se primeira parte só tem imagem, ainda adicionar título
            customContainer.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`**${title}**`)
            );
          }
          
          // Imagens removidas - apenas texto agora
          
          // Adicionar separador se não for a última parte
          if (i < parts.length - 1) {
            customContainer.addSeparatorComponents(
              new SeparatorBuilder()
                .setSpacing(SeparatorSpacingSize.Small)
                .setDivider(true)
            );
          }
        }
      }

      // Imagens removidas - apenas texto agora

      // Enviar mensagem no canal especificado
      await channel.send({
        components: [customContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
        suppressEmbeds: true
      });

      // Confirmar envio
      const confirmContainer = new ContainerBuilder();
      confirmContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `✅ **Mensagem enviada com sucesso!**\n\n` +
          `📝 **Canal:** ${channel}\n` +
          `📋 **Título:** ${title}\n` +
          `📄 **Descrição:** ${description.substring(0, 100)}${description.length > 100 ? '...' : ''}\n` +
          `${imageUrl ? `🖼️ **Imagem:** Incluída` : ''}`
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
      console.error('Erro ao enviar mensagem personalizada:', error);
      
      const errorContainer = new ContainerBuilder();
      errorContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro:** Não foi possível enviar a mensagem!\n\n' +
          'Verifique se:\n' +
          '• O canal existe e é acessível\n' +
          '• A URL da imagem é válida (se fornecida)\n' +
          '• O bot tem permissões necessárias'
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