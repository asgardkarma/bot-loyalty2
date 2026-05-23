const { Events } = require('discord.js');
const configManager = require('../utils/configManager');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    try {
      // Carregar configuração do servidor
      const guildConfig = configManager.getGuildConfig(member.guild.id);
      if (!guildConfig) return;

      const roleIds = guildConfig.autorole?.roles || [];

      if (roleIds.length === 0) {
        console.log(`[AUTOROLE] Nenhum cargo configurado para ${member.guild.name}`);
        return;
      }

      // Adicionar cargos
      const rolesToAdd = [];
      for (const roleId of roleIds) {
        const role = member.guild.roles.cache.get(roleId);
        if (role) {
          rolesToAdd.push(role);
        } else {
          console.log(`[AUTOROLE] Cargo ${roleId} não encontrado no servidor ${member.guild.name}`);
        }
      }

      if (rolesToAdd.length === 0) {
        console.log(`[AUTOROLE] Nenhum cargo válido para adicionar a ${member.user.tag}`);
        return;
      }

      // Adicionar todos os cargos de uma vez
      await member.roles.add(rolesToAdd);

      console.log(
        `[AUTOROLE] ${rolesToAdd.length} cargo(s) adicionado(s) a ${member.user.tag} (${member.id}): ` +
        rolesToAdd.map(r => r.name).join(', ')
      );

    } catch (error) {
      console.error(`[AUTOROLE] Erro ao adicionar cargos a ${member.user.tag}:`, error);
    }
  },
};
