const { 
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'lock',
  description: 'Tranca o canal para membros não falarem',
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
      
      // Remover permissão de enviar mensagens do @everyone
      await channel.permissionOverwrites.edit(message.guild.id, {
        SendMessages: false,
      });

      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`🔒 **Canal Trancado!**\nMembros não podem mais enviar mensagens neste canal.\n🔨 **Por:** <@${message.author.id}>`)
        );

      await message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    } catch (error) {
      console.error('Erro ao trancar canal:', error);
      
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ **Erro**\nOcorreu um erro ao tentar trancar o canal!')
        );
      
      message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }
  },
};
