const configManager = require('../../utils/configManager');

function hasLink(content) {
  const linkRegex = /(https?:\/\/[^\s]+)|(discord\.gg\/[^\s]+)|(discord\.com\/invite\/[^\s]+)/gi;
  return linkRegex.test(content);
}

async function handleMessage(message) {
  const guildConfig = configManager.getGuildConfig(message.guild.id);
  const config = guildConfig?.security?.antiLink;
  
  if (!config || !config.enabled) return;
  
  // Ignorar bots
  if (message.author.bot) return;
  
  // Verificar canais ignorados
  if (config.ignoredChannels && config.ignoredChannels.includes(message.channel.id)) {
    return;
  }
  
  // Verificar cargos ignorados
  if (config.ignoredRoles && message.member) {
    const hasIgnoredRole = message.member.roles.cache.some(role => 
      config.ignoredRoles.includes(role.id)
    );
    if (hasIgnoredRole) return;
  }
  
  // Verificar se tem link
  if (!hasLink(message.content)) return;
  
  // Verificar domínios permitidos
  if (config.allowedDomains && config.allowedDomains.length > 0) {
    const hasAllowedDomain = config.allowedDomains.some(domain => 
      message.content.toLowerCase().includes(domain.toLowerCase())
    );
    if (hasAllowedDomain) return;
  }
  
  console.log(`🔗 Link detectado de ${message.author.tag}: ${message.content.substring(0, 50)}...`);
  
  try {
    // Deletar mensagem
    await message.delete();
    
    if (config.action === 'delete') {
      await message.channel.send({
        content: `<@${message.author.id}> Links não são permitidos neste canal!`,
        allowedMentions: { parse: [] }
      });
      console.log(`🗑️ Mensagem com link deletada de ${message.author.tag}`);
    } else if (config.action === 'kick') {
      await message.member.kick('Anti-Link: Enviou link não autorizado');
      console.log(`👢 ${message.author.tag} expulso por enviar link`);
    } else if (config.action === 'ban') {
      await message.member.ban({ reason: 'Anti-Link: Enviou link não autorizado' });
      console.log(`🔨 ${message.author.tag} banido por enviar link`);
    }
  } catch (error) {
    console.error(`Erro ao processar link de ${message.author.tag}:`, error);
  }
}

module.exports = {
  handleMessage,
  hasLink
};
