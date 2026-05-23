const { Events } = require('discord.js');
const configManager = require('../../utils/configManager');

// Cache de convites
const inviteCache = new Map();

function saveInviteData(guildId, userId, inviterId, inviteCode) {
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) return;
    
    if (!guildConfig.invites) {
      guildConfig.invites = {};
    }
    
    guildConfig.invites[userId] = {
      inviterId,
      inviteCode,
      joinedAt: new Date().toISOString()
    };
    
    configManager.saveGuildConfig(guildId, guildConfig);
  } catch (error) {
    console.error('Erro ao salvar dados de convite:', error);
  }
}

async function cacheInvites(guild) {
  try {
    const invites = await guild.invites.fetch();
    inviteCache.set(guild.id, new Map(invites.map(inv => [inv.code, inv.uses])));
  } catch (error) {
    console.error('Erro ao cachear convites:', error);
  }
}

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    const guildConfig = configManager.getGuildConfig(member.guild.id);
    if (!guildConfig) return;
    
    const config = guildConfig.inviteTracker;
    if (!config || !config.enabled) return;
    
    try {
      const guild = member.guild;
      
      // Buscar convites atuais
      const newInvites = await guild.invites.fetch();
      const oldInvites = inviteCache.get(guild.id) || new Map();
      
      // Encontrar qual convite foi usado
      let usedInvite = null;
      for (const [code, invite] of newInvites) {
        const oldUses = oldInvites.get(code) || 0;
        if (invite.uses > oldUses) {
          usedInvite = invite;
          break;
        }
      }
      
      // Atualizar cache
      await cacheInvites(guild);
      
      if (usedInvite) {
        const inviter = usedInvite.inviter;
        
        // Salvar dados
        saveInviteData(guild.id, member.id, inviter.id, usedInvite.code);
        
        // Anunciar no canal
        if (config.announceChannelId) {
          const channel = guild.channels.cache.get(config.announceChannelId);
          if (channel) {
            await channel.send({
              content: `👋 ${member} entrou usando o convite de ${inviter} (código: \`${usedInvite.code}\`, ${usedInvite.uses} usos)`,
              allowedMentions: { parse: [] }
            });
          }
        }
        
        console.log(`📨 ${member.user.tag} convidado por ${inviter.tag} (${usedInvite.code})`);
      }
    } catch (error) {
      console.error('Erro no sistema de invite tracker:', error);
    }
  }
};

// Evento para cachear convites quando o bot inicia
module.exports.ready = {
  name: Events.ClientReady,
  async execute(client) {
    console.log('📨 Cacheando convites...');
    for (const guild of client.guilds.cache.values()) {
      const guildConfig = configManager.getGuildConfig(guild.id);
      if (guildConfig?.inviteTracker?.enabled) {
        await cacheInvites(guild);
      }
    }
    console.log('✅ Convites cacheados');
  }
};

// Evento para atualizar cache quando convite é criado
module.exports.inviteCreate = {
  name: Events.InviteCreate,
  async execute(invite) {
    const guildConfig = configManager.getGuildConfig(invite.guild.id);
    if (!guildConfig?.inviteTracker?.enabled) return;
    
    await cacheInvites(invite.guild);
  }
};

// Evento para atualizar cache quando convite é deletado
module.exports.inviteDelete = {
  name: Events.InviteDelete,
  async execute(invite) {
    const guildConfig = configManager.getGuildConfig(invite.guild.id);
    if (!guildConfig?.inviteTracker?.enabled) return;
    
    await cacheInvites(invite.guild);
  }
};
