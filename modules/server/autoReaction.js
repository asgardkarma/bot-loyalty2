const { Events } = require('discord.js');
const configManager = require('../../utils/configManager');

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    if (message.author.bot) return;
    if (!message.guild) return;
    
    const guildConfig = configManager.getGuildConfig(message.guild.id);
    if (!guildConfig) return;
    
    const config = guildConfig.autoReaction;
    if (!config || !config.rules || config.rules.length === 0) return;
    
    try {
      // Verificar cada regra
      for (const rule of config.rules) {
        if (!rule.enabled) continue;
        
        // Verificar se é o canal correto
        if (rule.channelId && rule.channelId !== message.channel.id) continue;
        
        // Adicionar reações
        if (rule.emojis && rule.emojis.length > 0) {
          for (const emoji of rule.emojis) {
            try {
              await message.react(emoji);
            } catch (error) {
              console.log(`⚠️ Não foi possível adicionar reação ${emoji}:`, error.message);
            }
          }
        }
      }
    } catch (error) {
      console.error('Erro no sistema de auto-reação:', error);
    }
  }
};
