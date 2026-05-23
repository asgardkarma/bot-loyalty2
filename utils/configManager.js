const fs = require('fs');
const path = require('path');

class ConfigManager {
  constructor() {
    this.dataPath = path.join(__dirname, '../data');
    this.guildsPath = path.join(this.dataPath, 'guilds');
    
    // Criar pasta de guilds se não existir
    if (!fs.existsSync(this.guildsPath)) {
      fs.mkdirSync(this.guildsPath, { recursive: true });
    }
  }

  /**
   * Obtém configuração de um servidor específico
   */
  getGuildConfig(guildId) {
    try {
      const guildConfigPath = path.join(this.guildsPath, `${guildId}.json`);
      
      // Se não existir, criar com valores padrão
      if (!fs.existsSync(guildConfigPath)) {
        const defaultConfig = {
          guildId: guildId,
          prefix: '!',
          botName: '',
          embedColor: '#ffffff',
          logChannels: {},
          
          // Configurações de segurança
          security: {
            antiRaid: { enabled: false, joinLimit: 10, timeWindow: 60 },
            antiBot: { enabled: false, action: 'kick', whitelist: [] },
            antiFake: { enabled: false, minAccountAge: 7, action: 'kick' },
            antiLink: { enabled: false, action: 'delete', ignoredChannels: [], ignoredRoles: [], allowedDomains: [] },
            antiSpam: {
              enabled: false,
              maxMessages: 5,
              timeWindow: 5,
              action: 'mute',
              muteDuration: 300,
              ignoredChannels: [],
              ignoredRoles: []
            },
            blacklist: { users: [] }
          },
          
          // Configurações do servidor
          server: {
            welcome: {
              enabled: false,
              channelId: '',
              message: 'Bem-vindo(a) {user} ao {server}! 🎉',
              dmEnabled: false,
              dmMessage: 'Olá {user}! Bem-vindo(a) ao {server}! 🎉'
            },
            autoMessage: { messages: [] },
            autoReaction: { rules: [] },
            captcha: { enabled: false, channelId: '', roleId: '', timeout: 300 },
            tempChannels: {
              enabled: false,
              creatorChannelId: '',
              categoryId: '',
              channelName: '🔊 {username}\'s channel'
            },
            counters: { channels: [] },
            inviteTracker: { enabled: false, announceChannelId: '' }
          },
          
          // Auto-role
          autorole: { roles: [] },
          
          // Tickets
          tickets: {
            general: {
              enabled: false,
              categoryId: '',
              staffRoleId: '',
              autoMention: true,
              requireCloseReason: true,
              logChannelId: ''
            },
            panels: [],
            ratings: {
              enabled: false,
              feedbackChannelId: ''
            }
          },
          
          // Comunidade
          community: {
            suggestions: { enabled: false, channelId: '', approvedChannelId: '', reviewRoleId: '' },
            giveaways: { active: [] },
            forms: { forms: [] },
            verification: { enabled: false, channelId: '', roleId: '', method: 'button' }
          },
          
          // Entretenimento
          entertainment: {
            social: {
              instagram: { enabled: false, channelId: '' },
              twitter: { enabled: false, channelId: '' },
              twitter: { enabled: false, channelId: '' },
              tellonym: { enabled: false, channelId: '' }
            },
            games: {
              match: { enabled: false, channelId: '' },
              orfanato: { enabled: false, channelId: '' }
            }
          },
          
          // VIP
          vip: {
            vip: { enabled: false, roleId: '', duration: 30 },
            vipFamily: { enabled: false, roleId: '', categoryId: '', maxMembers: 5 },
            economy: { enabled: false, currencyName: 'Coins', currencyEmoji: '💰', dailyAmount: 100 }
          },
          
          // Ferramentas
          tools: {
            embedMaker: { enabled: true },
            clone: { enabled: false },
            recorder: { enabled: false },
            usernameGen: { enabled: false }
          },
          
          // Dados dinâmicos (warns, invites, tickets ativos, avaliações)
          warns: {},
          invites: {},
          activeTickets: {},
          ticketRatings: {},
          
          createdAt: new Date().toISOString()
        };
        
        fs.writeFileSync(guildConfigPath, JSON.stringify(defaultConfig, null, 2), 'utf-8');
        console.log(`📝 Configuração criada para servidor ${guildId}`);
        return defaultConfig;
      }
      
      const data = fs.readFileSync(guildConfigPath, 'utf-8');
      const config = JSON.parse(data);
      
      // Garantir que todas as seções existem (para configs antigas)
      if (!config.warns) config.warns = {};
      if (!config.invites) config.invites = {};
      if (!config.activeTickets) config.activeTickets = {};
      if (!config.ticketRatings) config.ticketRatings = {};
      if (!config.security) config.security = {};
      if (!config.security.antiSpam) {
        config.security.antiSpam = {
          enabled: false,
          maxMessages: 5,
          timeWindow: 5,
          action: 'mute',
          muteDuration: 300,
          ignoredChannels: [],
          ignoredRoles: []
        };
      }
      
      return config;
    } catch (error) {
      console.error(`Erro ao ler config do servidor ${guildId}:`, error);
      return null;
    }
  }

  /**
   * Salva configuração de um servidor específico
   */
  saveGuildConfig(guildId, config) {
    try {
      const guildConfigPath = path.join(this.guildsPath, `${guildId}.json`);
      
      // Garantir que o guildId está no config
      config.guildId = guildId;
      config.updatedAt = new Date().toISOString();
      
      fs.writeFileSync(guildConfigPath, JSON.stringify(config, null, 2), 'utf-8');
      return true;
    } catch (error) {
      console.error(`Erro ao salvar config do servidor ${guildId}:`, error);
      return false;
    }
  }

  /**
   * Obtém canal de log específico de um servidor
   */
  getLogChannel(guildId, type) {
    const config = this.getGuildConfig(guildId);
    return config?.logChannels?.[type] || null;
  }

  /**
   * Obtém o prefixo de um servidor
   */
  getPrefix(guildId) {
    const config = this.getGuildConfig(guildId);
    return config?.prefix || '!';
  }

  /**
   * Obtém o nome customizado do bot para um servidor
   */
  getBotName(guildId) {
    const config = this.getGuildConfig(guildId);
    return config?.botName || '';
  }

  /**
   * Obtém a cor de embed de um servidor
   */
  getEmbedColor(guildId) {
    const config = this.getGuildConfig(guildId);
    return config?.embedColor || '#ffffff';
  }

  /**
   * Lista todos os servidores configurados
   */
  getAllGuilds() {
    try {
      const files = fs.readdirSync(this.guildsPath);
      return files
        .filter(file => file.endsWith('.json'))
        .map(file => file.replace('.json', ''));
    } catch (error) {
      console.error('Erro ao listar servidores:', error);
      return [];
    }
  }

  /**
   * Deleta configuração de um servidor
   */
  deleteGuildConfig(guildId) {
    try {
      const guildConfigPath = path.join(this.guildsPath, `${guildId}.json`);
      
      if (fs.existsSync(guildConfigPath)) {
        fs.unlinkSync(guildConfigPath);
        console.log(`🗑️ Configuração do servidor ${guildId} deletada`);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error(`Erro ao deletar config do servidor ${guildId}:`, error);
      return false;
    }
  }
}

// Exportar instância única (singleton)
module.exports = new ConfigManager();
