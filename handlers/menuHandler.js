/**
 * handlers/menuHandler.js
 * Gerencia todos os botões do menu principal (!menu)
 */

const configManager = require('../utils/configManager');
const msg = require('../messages');

const DASHBOARD_URL = process.env.DASHBOARD_URL || `http://localhost:${process.env.DASHBOARD_PORT || 3000}`;

const SUBMENUS = {
  geral: {
    title: '📊 Geral',
    options: [
      { id: 'perfil',  name: 'Perfil do Bot',    desc: 'Nome, prefixo, cor' },
      { id: 'logs',    name: 'Sistema de Logs',   desc: '18 tipos de logs' },
    ],
  },
  seguranca: {
    title: '🛡️ Segurança',
    options: [
      { id: 'antiraid',   name: 'Anti-Raid',   desc: 'Proteção contra raids' },
      { id: 'antibot',    name: 'Anti-Bot',    desc: 'Bloqueio de bots' },
      { id: 'antifake',   name: 'Anti-Fake',   desc: 'Contas recém-criadas' },
      { id: 'antilink',   name: 'Anti-Link',   desc: 'Bloqueio de links' },
      { id: 'warns',      name: 'Warns',       desc: 'Sistema de avisos' },
      { id: 'blacklist',  name: 'Blacklist',   desc: 'Ban automático' },
    ],
  },
  servidor: {
    title: '⚙️ Servidor',
    options: [
      { id: 'autorole',     name: 'Auto-Role',         desc: 'Cargos automáticos' },
      { id: 'welcome',      name: 'Boas-Vindas',        desc: 'Mensagens de entrada' },
      { id: 'captcha',      name: 'Captcha',            desc: 'Verificação de membros' },
      { id: 'tempchannels', name: 'Calls Temporárias',  desc: 'Canais auto-delete' },
    ],
  },
  tickets: {
    title: '🎫 Tickets',
    options: [
      { id: 'ticketconfig',  name: 'Configurações', desc: 'Config gerais' },
      { id: 'ticketpanels',  name: 'Painéis',       desc: 'Criar painéis' },
      { id: 'ticketratings', name: 'Avaliações',    desc: 'Sistema de estrelas' },
    ],
  },
  comunidade: {
    title: '👥 Comunidade',
    options: [
      { id: 'suggestions', name: 'Sugestões',   desc: 'Sistema de sugestões' },
      { id: 'verification', name: 'Verificação', desc: 'Verificar membros' },
    ],
  },
  vip: {
    title: '💎 VIP & Economia',
    options: [
      { id: 'vipsystem',  name: 'Sistema VIP',  desc: 'VIP individual' },
      { id: 'vipfamily',  name: 'VIP Família',  desc: 'VIP em grupo' },
      { id: 'economy',    name: 'Economia',     desc: 'Sistema de moedas' },
    ],
  },
  ferramentas: {
    title: '🔧 Ferramentas',
    options: [
      { id: 'embedmaker', name: 'Embed Maker', desc: 'Criar embeds' },
    ],
  },
};

/**
 * @param {import('discord.js').ButtonInteraction} interaction
 * @returns {boolean} true se tratou a interação
 */
async function handle(interaction) {
  const { customId } = interaction;

  // menu_help
  if (customId === 'menu_help') {
    const prefix = configManager.getGuildConfig(interaction.guildId)?.prefix || '!';
    return interaction.reply(msg.menuHelp(prefix));
  }

  // menu_dashboard
  if (customId === 'menu_dashboard') {
    return interaction.reply(msg.menuDashboard(DASHBOARD_URL));
  }

  // menu_back
  if (customId === 'menu_back') {
    return interaction.update(msg.menuMain(interaction.guild.name, interaction.user.id));
  }

  // config_<category>_<option>
  if (customId.startsWith('config_')) {
    return interaction.reply(msg.menuConfigRedirect(DASHBOARD_URL));
  }

  // menu_<category>
  if (customId.startsWith('menu_')) {
    const category = customId.split('_')[1];
    const payload = msg.menuSubmenu(category, SUBMENUS);
    if (!payload) return false;
    return interaction.update(payload);
  }

  return false;
}

module.exports = { handle };
