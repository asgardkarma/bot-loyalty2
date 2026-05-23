/**
 * Sistema de pré-configuração automática do servidor
 * Cria canais de log e configurações padrão quando o bot entra
 */

const { ChannelType, PermissionFlagsBits } = require('discord.js');
const configManager = require('./configManager');

class ServerSetup {
  /**
   * Configura o servidor automaticamente
   */
  async setupServer(guild) {
    console.log(`\n🔧 Iniciando configuração automática do servidor: ${guild.name}`);
    
    try {
      // 1. Criar categoria de logs
      const logsCategory = await this.createLogsCategory(guild);
      
      // 2. Criar canais de log
      const logChannels = await this.createLogChannels(guild, logsCategory);
      
      // 3. Atualizar config.json
      await this.updateConfig(guild.id, logChannels);
      
      // 4. Criar arquivos de dados padrão
      await this.createDefaultDataFiles(guild.id);
      
      // 5. Enviar mensagem de boas-vindas
      await this.sendWelcomeMessage(guild);
      
      console.log(`✅ Configuração automática concluída para: ${guild.name}\n`);
      
      return true;
    } catch (error) {
      console.error('❌ Erro na configuração automática:', error);
      return false;
    }
  }

  /**
   * Cria categoria de logs
   */
  async createLogsCategory(guild) {
    console.log('📁 Criando categoria de logs...');
    
    // Verificar se já existe
    let category = guild.channels.cache.find(
      ch => ch.type === ChannelType.GuildCategory && ch.name === '📋 LOGS'
    );
    
    if (!category) {
      category = await guild.channels.create({
        name: '📋 LOGS',
        type: ChannelType.GuildCategory,
        permissionOverwrites: [
          {
            id: guild.id, // @everyone
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: guild.members.me.id, // Bot
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
          }
        ]
      });
      console.log('  ✅ Categoria criada');
    } else {
      console.log('  ℹ️  Categoria já existe');
    }
    
    return category;
  }

  /**
   * Cria canais de log
   */
  async createLogChannels(guild, category) {
    console.log('📝 Criando canais de log...');
    
    const logTypes = [
      { name: '📝-canais', key: 'channelsUpdate' },
      { name: '🎭-cargos', key: 'rolesUpdate' },
      { name: '👥-membros', key: 'membersUpdate' },
      { name: '💬-mensagens', key: 'messageLogs' },
      { name: '🔨-banimentos', key: 'banLogs' },
      { name: '🎤-voz', key: 'voiceLogs' },
      { name: '🔇-mutes', key: 'muteLogs' },
      { name: '⚠️-spam', key: 'spam' },
      { name: '🖥️-servidor', key: 'serverUpdate' },
      { name: '⚖️-moderacao', key: 'moderation' },
      { name: '😀-emojis', key: 'emoji' },
      { name: '🎨-stickers', key: 'sticker' },
      { name: '📌-pins', key: 'pin' },
      { name: '🔗-convites', key: 'invite' },
      { name: '❤️-reacoes', key: 'reaction' },
      { name: '🔌-integracoes', key: 'integration' },
      { name: '📅-eventos', key: 'event' },
      { name: '🧵-threads', key: 'thread' }
    ];

    const channels = {};

    for (const logType of logTypes) {
      // Verificar se já existe
      let channel = guild.channels.cache.find(
        ch => ch.name === logType.name && ch.parentId === category.id
      );

      if (!channel) {
        channel = await guild.channels.create({
          name: logType.name,
          type: ChannelType.GuildText,
          parent: category.id,
          permissionOverwrites: [
            {
              id: guild.id, // @everyone
              deny: [PermissionFlagsBits.ViewChannel]
            },
            {
              id: guild.members.me.id, // Bot
              allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            }
          ]
        });
        console.log(`  ✅ Canal criado: ${logType.name}`);
      } else {
        console.log(`  ℹ️  Canal já existe: ${logType.name}`);
      }

      channels[logType.key] = channel.id;
    }

    return channels;
  }

  /**
   * Atualiza config.json
   */
  async updateConfig(guildId, logChannels) {
    console.log('⚙️  Atualizando config.json...');
    
    const config = configManager.getConfig() || {};
    
    config.guildId = guildId;
    config.prefix = config.prefix || '!';
    config.logChannels = logChannels;
    
    configManager.saveConfig(config);
    console.log('  ✅ Config.json atualizado');
  }

  /**
   * Cria arquivos de dados padrão
   */
  async createDefaultDataFiles(guildId) {
    console.log('📦 Criando arquivos de dados padrão...');
    
    const defaultFiles = {
      'bot_profile.json': {
        customName: '',
        customPrefix: '!',
        embedColor: '#ffffff'
      },
      'security_config.json': {
        antiRaid: { enabled: false, joinLimit: 10, timeWindow: 60 },
        antiBot: { enabled: false, action: 'kick', whitelist: [] },
        antiFake: { enabled: false, minAccountAge: 7, action: 'kick' },
        antiLink: { enabled: false, action: 'delete', ignoredChannels: [], ignoredRoles: [], allowedDomains: [] },
        warns: { action3Warns: 'none', action5Warns: 'none', logChannel: '' },
        blacklist: { users: [] }
      },
      'server_config.json': {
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
      'tickets_config.json': {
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
      'community_config.json': {
        suggestions: { enabled: false, channelId: '', approvedChannelId: '', reviewRoleId: '' },
        giveaways: { active: [] },
        forms: { forms: [] },
        verification: { enabled: false, channelId: '', roleId: '', method: 'button' }
      },
      'entertainment_config.json': {
        social: {
          instagram: { enabled: false, channelId: '' },
          twitter: { enabled: false, channelId: '' },
          tellonym: { enabled: false, channelId: '' }
        },
        games: {
          match: { enabled: false, channelId: '' },
          orfanato: { enabled: false, channelId: '' }
        }
      },
      'vip_config.json': {
        vip: { enabled: false, roleId: '', duration: 30 },
        vipFamily: { enabled: false, roleId: '', categoryId: '', maxMembers: 5 },
        economy: { enabled: false, currencyName: 'Coins', currencyEmoji: '💰', dailyAmount: 100 }
      },
      'tools_config.json': {
        embedMaker: { enabled: true },
        clone: { enabled: false },
        recorder: { enabled: false },
        usernameGen: { enabled: false }
      },
      'autorole_config.json': {
        roles: []
      },
      'warns.json': {},
      'invites.json': {},
      'tickets_active.json': {},
      'tickets_ratings.json': {},
      'groles_permissions.json': {},
      'role_permissions.json': {}
    };

    for (const [filename, data] of Object.entries(defaultFiles)) {
      const existing = configManager.getData(filename);
      if (!existing) {
        configManager.saveData(filename, data);
        console.log(`  ✅ Criado: ${filename}`);
      } else {
        console.log(`  ℹ️  Já existe: ${filename}`);
      }
    }
  }

  /**
   * Envia mensagem de boas-vindas no canal principal
   */
  async sendWelcomeMessage(guild) {
    console.log('💬 Enviando mensagem de boas-vindas...');
    
    try {
      const { 
        ContainerBuilder, 
        TextDisplayBuilder, 
        SeparatorBuilder, 
        SeparatorSpacingSize,
        MessageFlags
      } = require('discord.js');

      // Encontrar canal de texto principal
      const channel = guild.channels.cache.find(
        ch => ch.type === ChannelType.GuildText && 
              ch.permissionsFor(guild.members.me).has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.ViewChannel])
      );

      if (!channel) {
        console.log('  ⚠️  Nenhum canal disponível para enviar mensagem');
        return;
      }

      const container = new ContainerBuilder();

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**🎉 Obrigado por me adicionar ao servidor!**\n\n` +
          `Olá! Sou um bot completo de gerenciamento Discord.\n\n` +
          `**✅ Configuração Automática Concluída:**\n` +
          `• 📋 Categoria de logs criada\n` +
          `• 📝 18 canais de log configurados\n` +
          `• 📦 Arquivos de dados inicializados\n` +
          `• ⚙️ Sistema pronto para uso\n\n` +
          `**🎮 Comandos Disponíveis:**\n` +
          `Digite \`!menu\` para ver todos os comandos\n\n` +
          `**📊 Dashboard Web:**\n` +
          `Acesse: \`http://localhost:${process.env.DASHBOARD_PORT || 3000}\`\n` +
          `Senha padrão: \`${process.env.DASHBOARD_PASSWORD || 'admin123'}\`\n\n` +
          `**🚀 Próximos Passos:**\n` +
          `1. Acesse o dashboard para configurar funcionalidades\n` +
          `2. Use \`!menu\` para ver comandos disponíveis\n` +
          `3. Configure permissões de administrador\n` +
          `4. Personalize o bot conforme suas necessidades`
        )
      );

      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setSpacing(SeparatorSpacingSize.Small)
          .setDivider(true)
      );

      await channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

      console.log(`  ✅ Mensagem enviada em: #${channel.name}`);
    } catch (error) {
      console.error('  ❌ Erro ao enviar mensagem:', error);
    }
  }
}

module.exports = new ServerSetup();
