const { 
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require('discord.js');

module.exports = {
  name: 'ping',
  description: 'Verifica a latência do bot',
  async execute(message, args) {
    const sent = await message.reply('🏓 Calculando ping...');
    const latency = sent.createdTimestamp - message.createdTimestamp;
    const apiLatency = Math.round(message.client.ws.ping);

    const container = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**🏓 Pong!**\n` +
          `⏱️ **Latência:** ${latency}ms\n` +
          `📡 **API Discord:** ${apiLatency}ms`
        )
      );

    await sent.edit({
      content: '',
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  },
};
