const { 
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'clear',
  description: 'Limpa mensagens do canal',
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

    // Verificar se foi especificado um número
    const amount = parseInt(args[0]);

    if (isNaN(amount) || amount < 1 || amount > 100) {
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ **Erro**\nVocê precisa especificar um número entre 1 e 100!\n\n**Uso:** `!clear <quantidade>`')
        );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    try {
      // Deletar as mensagens (máximo 100 por vez)
      const deleteAmount = Math.min(amount + 1, 100); // +1 para incluir o comando, mas máximo 100
      const deleted = await message.channel.bulkDelete(deleteAmount, true);

      // Enviar mensagem de confirmação
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`✅ **Mensagens Limpas**\n${deleted.size - 1} mensagens foram deletadas!`)
        );

      const reply = await message.channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

      // Deletar a mensagem de confirmação após 5 segundos
      setTimeout(() => reply.delete().catch(() => {}), 5000);
    } catch (error) {
      console.error('Erro ao limpar mensagens:', error);
      
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ **Erro**\nOcorreu um erro ao tentar limpar as mensagens!')
        );
      
      message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }
  },
};
