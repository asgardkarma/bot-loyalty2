const { 
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'nuke',
  description: 'Recria o canal (deleta e cria novamente)',
  async execute(message, args) {
    // Verificar se o usuário tem permissão de administrador
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ **Erro**\nVocê precisa ser administrador para usar este comando!')
        );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    try {
      const channel = message.channel;
      
      // Salvar informações do canal
      const channelName = channel.name;
      const channelPosition = channel.position;
      const channelParent = channel.parent;
      const channelTopic = channel.topic;
      const channelNsfw = channel.nsfw;
      const channelRateLimitPerUser = channel.rateLimitPerUser;
      const channelPermissionOverwrites = channel.permissionOverwrites.cache;

      // Criar novo canal
      const newChannel = await channel.clone({
        name: channelName,
        position: channelPosition,
        parent: channelParent,
        topic: channelTopic,
        nsfw: channelNsfw,
        rateLimitPerUser: channelRateLimitPerUser,
        permissionOverwrites: channelPermissionOverwrites,
        reason: `Canal recriado por ${message.author.tag}`,
      });

      // Deletar canal antigo
      await channel.delete();

      // Enviar mensagem no novo canal
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`💣 **Canal Recriado!**\n🔨 **Por:** <@${message.author.id}>`)
        );

      await newChannel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    } catch (error) {
      console.error('Erro ao recriar canal:', error);
      
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ **Erro**\nOcorreu um erro ao tentar recriar o canal!')
        );
      
      message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }
  },
};
