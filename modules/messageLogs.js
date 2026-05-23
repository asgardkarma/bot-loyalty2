const { Events } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.MessageDelete,
  async execute(message) {
    const guildId = message.guild?.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;
    if (!message.author) return; // Mensagem não está em cache
    if (message.author.bot) return;

    const logChannel = message.guild.channels.cache.get(configManager.getLogChannel(guildId, 'messageLogs'));
    if (!logChannel) return;

    try {
      const content = message.content || '*Sem conteúdo de texto*';
      const attachmentsArray = Array.from(message.attachments.values());
      
      // Separar imagens de outros arquivos
      const images = attachmentsArray.filter(att => att.contentType?.startsWith('image/'));
      const otherFiles = attachmentsArray.filter(att => !att.contentType?.startsWith('image/'));
      
      // Apenas mostrar arquivos não-imagem no texto
      let attachmentsInfo = '';
      if (otherFiles.length > 0) {
        attachmentsInfo = '\n\n📎 **Arquivos:**';
        otherFiles.forEach((attachment) => {
          const size = (attachment.size / 1024).toFixed(2);
          attachmentsInfo += `\n• ${attachment.name} (${size} KB)`;
          if (attachment.contentType) {
            attachmentsInfo += ` - ${attachment.contentType}`;
          }
        });
      }

      const description = [
        `👤 **Autor:** ${LoggerUtil.formatUserMention(message.author.id)} (${message.author.tag})`,
        `📝 **Canal:** <#${message.channel.id}>`,
        `🆔 **ID da Mensagem:** ${message.id}`,
        `🕐 **Deletada em:** ${LoggerUtil.formatTimestamp()}`,
        '',
        `**Conteúdo:**`,
        `${content.substring(0, 500)}${content.length > 500 ? '...' : ''}`,
        attachmentsInfo,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🗑️ Mensagem Deletada',
        description,
        attachmentsArray
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção de mensagem:', error);
    }
  },
};

module.exports.messageUpdate = {
  name: Events.MessageUpdate,
  async execute(oldMessage, newMessage) {
    const guildId = newMessage.guild?.id;
    if (!guildId) return;
    const config = configManager.getGuildConfig(guildId);
    if (!config) return;
    if (!newMessage.author) return; // Mensagem não está em cache
    if (newMessage.author.bot) return;
    if (oldMessage.content === newMessage.content) return;

    const logChannel = newMessage.guild.channels.cache.get(configManager.getLogChannel(guildId, 'messageLogs'));
    if (!logChannel) return;

    try {
      const oldContent = oldMessage.content || '*Sem conteúdo*';
      const newContent = newMessage.content || '*Sem conteúdo*';

      const description = [
        `👤 **Autor:** ${LoggerUtil.formatUserMention(newMessage.author.id)} (${newMessage.author.tag})`,
        `📝 **Canal:** <#${newMessage.channel.id}>`,
        `🔗 **Link:** [Ir para mensagem](${newMessage.url})`,
        `🕐 **Editada em:** ${LoggerUtil.formatTimestamp()}`,
        '',
        `**Antes:**`,
        `${oldContent.substring(0, 250)}${oldContent.length > 250 ? '...' : ''}`,
        '',
        `**Depois:**`,
        `${newContent.substring(0, 250)}${newContent.length > 250 ? '...' : ''}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '✏️ Mensagem Editada',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar edição de mensagem:', error);
    }
  },
};

module.exports.messageBulkDelete = {
  name: Events.MessageBulkDelete,
  async execute(messages) {
    const firstMessage = messages.first();
    const guildId = firstMessage?.guild?.id;
    if (!guildId) return;

    const logChannel = firstMessage.guild.channels.cache.get(configManager.getLogChannel(guildId, 'messageLogs'));
    if (!logChannel) return;

    try {
      const description = [
        `📝 **Canal:** <#${firstMessage.channel.id}>`,
        `🔢 **Quantidade:** ${messages.size} mensagens`,
        `🕐 **Deletadas em:** ${LoggerUtil.formatTimestamp()}`,
      ].join('\n');

      const component = LoggerUtil.createLogComponent(
        '🗑️ Mensagens Deletadas em Massa',
        description
      );

      await logChannel.send(component);
    } catch (error) {
      console.error('Erro ao registrar deleção em massa:', error);
    }
  },
};
