const { Events } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

// Nota: Este módulo registra reações apenas em canais importantes
// Para evitar spam de logs, você pode configurar canais específicos

module.exports = {
  name: Events.MessageReactionAdd,
  async execute(reaction, user) {
    const guildId = reaction.message.guild?.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;
    if (user.bot) return;

    const logChannel = reaction.message.guild.channels.cache.get(configManager.getLogChannel(guildId, 'reaction'));
    if (!logChannel) return;

    try {
      // Buscar mensagem parcial se necessário
      if (reaction.partial) {
        await reaction.fetch();
      }
      if (reaction.message.partial) {
        await reaction.message.fetch();
      }

      const description = [
        `👤 **Usuário:** ${LoggerUtil.formatUserMention(user.id)}`,
        `😀 **Reação:** ${reaction.emoji}`,
        `📝 **Mensagem:** [Ir para mensagem](${reaction.message.url})`,
        `📍 **Canal:** <#${reaction.message.channel.id}>`,
        `✍️ **Autor da mensagem:** ${LoggerUtil.formatUserMention(reaction.message.author.id)}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '➕ Reação Adicionada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar adição de reação:', error);
    }
  },
};

module.exports.reactionRemove = {
  name: Events.MessageReactionRemove,
  async execute(reaction, user) {
    const guildId = reaction.message.guild?.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;
    if (user.bot) return;

    const logChannel = reaction.message.guild.channels.cache.get(configManager.getLogChannel(guildId, 'reaction'));
    if (!logChannel) return;

    try {
      // Buscar mensagem parcial se necessário
      if (reaction.partial) {
        await reaction.fetch();
      }
      if (reaction.message.partial) {
        await reaction.message.fetch();
      }

      const description = [
        `👤 **Usuário:** ${LoggerUtil.formatUserMention(user.id)}`,
        `😀 **Reação:** ${reaction.emoji}`,
        `📝 **Mensagem:** [Ir para mensagem](${reaction.message.url})`,
        `📍 **Canal:** <#${reaction.message.channel.id}>`,
        `✍️ **Autor da mensagem:** ${LoggerUtil.formatUserMention(reaction.message.author.id)}`,
        `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '➖ Reação Removida',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar remoção de reação:', error);
    }
  },
};
