const { Events, ChannelType, PermissionFlagsBits } = require('discord.js');
const configManager = require('../../utils/configManager');

// Rastreamento de canais temporários
const tempChannels = new Map();

module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const guildConfig = configManager.getGuildConfig(newState.guild.id);
    if (!guildConfig) return;
    
    const config = guildConfig.tempChannels;
    if (!config || !config.enabled) return;
    
    const member = newState.member;
    const guild = newState.guild;
    
    try {
      // Usuário entrou em um canal
      if (newState.channelId && newState.channelId === config.creatorChannelId) {
        // Criar canal temporário
        const channelName = config.channelName
          .replace(/{username}/g, member.user.username)
          .replace(/{user}/g, member.user.username);
        
        const tempChannel = await guild.channels.create({
          name: channelName,
          type: ChannelType.GuildVoice,
          parent: config.categoryId || newState.channel.parentId,
          permissionOverwrites: [
            {
              id: member.id,
              allow: [
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.MoveMembers,
                PermissionFlagsBits.MuteMembers
              ]
            }
          ]
        });
        
        // Mover usuário para o canal temporário
        await member.voice.setChannel(tempChannel);
        
        // Registrar canal temporário
        tempChannels.set(tempChannel.id, {
          ownerId: member.id,
          createdAt: Date.now()
        });
        
        console.log(`🔊 Canal temporário criado: ${tempChannel.name} por ${member.user.tag}`);
      }
      
      // Usuário saiu de um canal
      if (oldState.channelId && tempChannels.has(oldState.channelId)) {
        const channel = oldState.channel;
        
        // Verificar se o canal está vazio
        if (channel && channel.members.size === 0) {
          tempChannels.delete(channel.id);
          await channel.delete('Canal temporário vazio');
          console.log(`🗑️ Canal temporário deletado: ${channel.name}`);
        }
      }
    } catch (error) {
      console.error('Erro no sistema de canais temporários:', error);
    }
  }
};
