const { Events } = require('discord.js');
const LoggerUtil = require('../utils/logger');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const guildId = newState.guild.id;
    
    const logChannel = newState.guild.channels.cache.get(
      configManager.getLogChannel(guildId, 'voiceLogs')
    );
    if (!logChannel) return;

    try {
      const member = newState.member;

      // Entrou em um canal de voz
      if (!oldState.channel && newState.channel) {
        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🔊 **Canal:** ${newState.channel.name}`,
          `🕐 **Entrou em:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
        '🔊 Entrou no Canal de Voz',
        description
      );

        await logChannel.send(component);
        return; // Não processar outras mudanças de estado ao entrar
      }
      
      // Saiu de um canal de voz
      else if (oldState.channel && !newState.channel) {
        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🔊 **Canal:** ${oldState.channel.name}`,
          `🕐 **Saiu em:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
        '🔇 Saiu do Canal de Voz',
        description
      );

        await logChannel.send(component);
        return; // Não processar outras mudanças de estado ao sair
      }
      
      // Mudou de canal de voz
      else if (oldState.channel && newState.channel && oldState.channel.id !== newState.channel.id) {
        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🔊 **De:** ${oldState.channel.name}`,
          `🔊 **Para:** ${newState.channel.name}`,
          `🕐 **Mudou em:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
        '🔄 Mudou de Canal de Voz',
        description
      );

        await logChannel.send(component);
        return; // Não processar outras mudanças de estado ao mudar de canal
      }

      // APENAS registrar mudanças de estado se o usuário JÁ ESTÁ em um canal
      // (não durante entrada/saída/mudança de canal)
      
      // Mutou/desmutou (apenas se já estava no canal)
      if (oldState.channel && newState.channel && oldState.selfMute !== newState.selfMute) {
        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🔊 **Canal:** ${newState.channel.name}`,
          `🎤 **Status:** ${newState.selfMute ? 'Mutou o microfone' : 'Desmutou o microfone'}`,
          `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
          newState.selfMute ? '🔇 Microfone Mutado' : '🎤 Microfone Desmutado',
          description
        );

        await logChannel.send(component);
      }

      // Ensurdeceu/desensurdeceu (apenas se já estava no canal)
      if (oldState.channel && newState.channel && oldState.selfDeaf !== newState.selfDeaf) {
        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🔊 **Canal:** ${newState.channel.name}`,
          `🔇 **Status:** ${newState.selfDeaf ? 'Ensurdeceu' : 'Desensurdeceu'}`,
          `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
          newState.selfDeaf ? '🔇 Ensurdeceu' : '🔊 Desensurdeceu',
          description
        );

        await logChannel.send(component);
      }

      // Começou/parou streaming (apenas se já estava no canal)
      if (oldState.channel && newState.channel && oldState.streaming !== newState.streaming) {
        const description = [
          `👤 **Membro:** ${LoggerUtil.formatUserMention(member.id)} (${member.user.tag})`,
          `🔊 **Canal:** ${newState.channel.name}`,
          `📺 **Status:** ${newState.streaming ? 'Começou a transmitir' : 'Parou de transmitir'}`,
          `🕐 **Data:** ${LoggerUtil.formatTimestamp()}`,
        ].join('\n');

        const component = LoggerUtil.createLogComponent(
          newState.streaming ? '📺 Começou Stream' : '📺 Parou Stream',
          description
        );

        await logChannel.send(component);
      }

    } catch (error) {
      console.error('Erro ao registrar evento de voz:', error);
    }
  },
};
