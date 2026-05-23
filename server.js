const express = require('express');
const path = require('path');
const fs = require('fs');
const compression = require('compression');
const configManager = require('../utils/configManager');
require('dotenv').config();

const app = express();

// Middleware de compressão (reduz uso de memória e banda)
app.use(compression({
  level: 6, // Nível de compressão (0-9, 6 é balanceado)
  threshold: 1024, // Apenas comprimir respostas > 1KB
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  }
}));

// Middleware
app.use(express.json({ limit: '1mb' })); // Limitar tamanho de JSON
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1h', // Cache de 1 hora para arquivos estáticos
  etag: true
}));

// Senha do dashboard (do .env)
const DASHBOARD_PASSWORD = process.env.DASHBOARD_PASSWORD || 'admin123';

// Store de sessões simples (em memória)
const sessions = new Map();

// Carregar permissões do dashboard
function loadDashboardPermissions() {
  const permPath = path.join(__dirname, '../data/dashboard_permissions.json');
  if (!fs.existsSync(permPath)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(permPath, 'utf-8'));
  } catch (error) {
    console.error('❌ Erro ao carregar permissões:', error);
    return {};
  }
}

// Salvar permissões do dashboard
function saveDashboardPermissions(permissions) {
  const permPath = path.join(__dirname, '../data/dashboard_permissions.json');
  try {
    fs.writeFileSync(permPath, JSON.stringify(permissions, null, 2));
    return true;
  } catch (error) {
    console.error('❌ Erro ao salvar permissões:', error);
    return false;
  }
}

// Verificar se usuário tem acesso ao servidor
async function hasServerAccess(userId, guildId) {
  const client = global.discordClient;
  if (!client) return false;
  
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return false;
  
  // Verificar se é o dono do servidor
  if (guild.ownerId === userId) return true;
  
  // Verificar se o usuário é membro do servidor e tem permissão de administrador
  try {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (member && member.permissions.has('Administrator')) return true;
  } catch (error) {
    console.error('Erro ao verificar membro:', error);
  }
  
  // Verificar se está na lista de permitidos
  const permissions = loadDashboardPermissions();
  if (permissions[guildId] && permissions[guildId].allowedUsers) {
    return permissions[guildId].allowedUsers.includes(userId);
  }
  
  return false;
}

// Middleware de autenticação
function requireAuth(req, res, next) {
  const sessionId = req.headers['x-session-id'];
  
  if (!sessionId || !sessions.has(sessionId)) {
    return res.status(401).json({ error: 'Não autenticado' });
  }
  
  const session = sessions.get(sessionId);
  if (Date.now() > session.expires) {
    sessions.delete(sessionId);
    return res.status(401).json({ error: 'Sessão expirada' });
  }
  
  req.userId = session.userId; // Adicionar userId ao request
  next();
}

// Middleware de verificação de acesso ao servidor
async function requireServerAccess(req, res, next) {
  const { guildId } = req.params;
  const userId = req.userId;
  
  const hasAccess = await hasServerAccess(userId, guildId);
  if (!hasAccess) {
    return res.status(403).json({ error: 'Você não tem permissão para acessar este servidor' });
  }
  
  next();
}

// Gerar ID de sessão
function generateSessionId() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// ============================================================
// ROTAS DE AUTENTICAÇÃO
// ============================================================

// Login
app.post('/api/login', (req, res) => {
  const { password, userId } = req.body;
  
  if (password !== DASHBOARD_PASSWORD) {
    return res.status(401).json({ error: 'Senha incorreta' });
  }
  
  if (!userId || !userId.trim()) {
    return res.status(400).json({ error: 'Discord User ID é obrigatório' });
  }
  
  const sessionId = generateSessionId();
  sessions.set(sessionId, {
    userId: userId.trim(),
    createdAt: Date.now(),
    expires: Date.now() + (24 * 60 * 60 * 1000) // 24 horas
  });
  
  console.log(`✅ Login realizado - User ID: ${userId}`);
  res.json({ sessionId });
});

// Logout
app.post('/api/logout', (req, res) => {
  const sessionId = req.headers['x-session-id'];
  if (sessionId) {
    sessions.delete(sessionId);
  }
  res.json({ success: true });
});

// Verificar sessão
app.get('/api/check-auth', requireAuth, (req, res) => {
  res.json({ authenticated: true });
});

// Obter dados do usuário do Discord
app.get('/api/user', requireAuth, async (req, res) => {
  const userId = req.userId;
  const client = global.discordClient;
  
  if (!client) {
    return res.status(503).json({ error: 'Bot não está conectado' });
  }
  
  try {
    // Buscar usuário do Discord
    const user = await client.users.fetch(userId).catch(() => null);
    
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    
    res.json({
      id: user.id,
      username: user.username,
      discriminator: user.discriminator,
      avatar: user.avatar,
      avatarURL: user.displayAvatarURL({ dynamic: true, size: 256 }),
      bot: user.bot,
      system: user.system,
      createdAt: user.createdAt
    });
  } catch (error) {
    console.error('Erro ao buscar usuário:', error);
    res.status(500).json({ error: 'Erro ao buscar dados do usuário' });
  }
});

// ============================================================
// ESTATÍSTICAS GLOBAIS
// ============================================================

// Obter estatísticas globais do bot
app.get('/api/stats', requireAuth, (req, res) => {
  const client = global.discordClient;
  
  if (!client) {
    return res.status(503).json({ error: 'Bot não está conectado' });
  }
  
  try {
    // Calcular estatísticas globais
    const servers = client.guilds.cache.size;
    let members = 0;
    let channels = 0;
    
    client.guilds.cache.forEach(guild => {
      members += guild.memberCount;
      channels += guild.channels.cache.size;
    });
    
    // Calcular uptime em segundos
    const uptime = Math.floor(client.uptime / 1000);
    
    res.json({
      servers,
      members,
      channels,
      uptime,
      ping: client.ws.ping
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas:', error);
    res.status(500).json({ error: 'Erro ao obter estatísticas' });
  }
});

// ============================================================
// ESTATÍSTICAS GLOBAIS DO BOT
// ============================================================

// Obter estatísticas globais do bot
app.get('/api/stats', requireAuth, (req, res) => {
  const client = global.discordClient;
  
  if (!client) {
    return res.status(503).json({ error: 'Bot não está conectado' });
  }
  
  try {
    // Calcular estatísticas globais
    const servers = client.guilds.cache.size;
    let members = 0;
    let channels = 0;
    
    client.guilds.cache.forEach(guild => {
      members += guild.memberCount;
      channels += guild.channels.cache.size;
    });
    
    // Calcular uptime
    const uptimeMs = client.uptime || 0;
    const uptimeSeconds = Math.floor(uptimeMs / 1000);
    const days = Math.floor(uptimeSeconds / 86400);
    const hours = Math.floor((uptimeSeconds % 86400) / 3600);
    const minutes = Math.floor((uptimeSeconds % 3600) / 60);
    const uptime = `${days}d ${hours}h ${minutes}m`;
    
    // Ping do bot
    const ping = client.ws.ping;
    
    res.json({
      servers,
      members,
      channels,
      uptime,
      ping
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas:', error);
    res.status(500).json({ error: 'Erro ao obter estatísticas do bot' });
  }
});

// ============================================================
// GERENCIAMENTO DE SERVIDORES
// ============================================================

// Listar servidores que o usuário tem acesso
app.get('/api/servers', requireAuth, async (req, res) => {
  const userId = req.userId;
  const client = global.discordClient;
  
  if (!client) {
    return res.status(503).json({ error: 'Bot não está conectado' });
  }
  
  try {
    const accessibleServers = [];
    
    for (const [guildId, guild] of client.guilds.cache) {
      const hasAccess = await hasServerAccess(userId, guildId);
      
      if (hasAccess) {
        accessibleServers.push({
          id: guild.id,
          name: guild.name,
          icon: guild.iconURL({ dynamic: true }),
          memberCount: guild.memberCount,
          ownerId: guild.ownerId,
          isOwner: guild.ownerId === userId
        });
      }
    }
    
    res.json({ servers: accessibleServers });
  } catch (error) {
    console.error('Erro ao listar servidores:', error);
    res.status(500).json({ error: 'Erro ao listar servidores' });
  }
});

// Obter informações de um servidor específico
app.get('/api/servers/:guildId', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const client = global.discordClient;
  
  const guild = client.guilds.cache.get(guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Servidor não encontrado' });
  }
  
  res.json({
    id: guild.id,
    name: guild.name,
    icon: guild.iconURL({ dynamic: true }),
    memberCount: guild.memberCount,
    ownerId: guild.ownerId,
    channels: guild.channels.cache.map(c => ({
      id: c.id,
      name: c.name,
      type: c.type,
      parentId: c.parentId
    })),
    roles: guild.roles.cache.map(r => ({
      id: r.id,
      name: r.name,
      color: r.hexColor,
      position: r.position
    }))
  });
});

// Obter estatísticas de um servidor específico
app.get('/api/servers/:guildId/stats', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const client = global.discordClient;
  
  const guild = client.guilds.cache.get(guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Servidor não encontrado' });
  }
  
  try {
    // Contar membros humanos e bots
    let humans = 0;
    let bots = 0;
    let onlineMembers = 0;
    
    guild.members.cache.forEach(member => {
      if (member.user.bot) {
        bots++;
      } else {
        humans++;
      }
      
      // Contar membros online (não offline)
      if (member.presence && member.presence.status !== 'offline') {
        onlineMembers++;
      }
    });
    
    // Contar canais por tipo
    let textChannels = 0;
    let voiceChannels = 0;
    let categories = 0;
    
    guild.channels.cache.forEach(channel => {
      if (channel.type === 0) textChannels++; // GUILD_TEXT
      else if (channel.type === 2) voiceChannels++; // GUILD_VOICE
      else if (channel.type === 4) categories++; // GUILD_CATEGORY
    });
    
    res.json({
      memberCount: guild.memberCount,
      humans,
      bots,
      onlineMembers,
      textChannels,
      voiceChannels,
      categories,
      roles: guild.roles.cache.size - 1, // Excluir @everyone
      emojis: guild.emojis.cache.size,
      boostLevel: guild.premiumTier,
      boostCount: guild.premiumSubscriptionCount || 0
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas do servidor:', error);
    res.status(500).json({ error: 'Erro ao obter estatísticas do servidor' });
  }
});

// Obter configuração completa de um servidor
app.get('/api/servers/:guildId/config', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig);
  } catch (error) {
    console.error('Erro ao carregar configuração:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração do servidor' });
  }
});

// Atualizar configuração completa de um servidor
app.post('/api/servers/:guildId/config', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { config } = req.body;
  
  try {
    if (!configManager.saveGuildConfig(guildId, config)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Configuração completa atualizada para servidor ${guildId}`);
    res.json({ success: true, config });
  } catch (error) {
    console.error('Erro ao salvar configuração:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração do servidor' });
  }
});

// Gerenciar permissões de acesso ao dashboard
app.get('/api/servers/:guildId/permissions', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId } = req.params;
  const userId = req.userId;
  const client = global.discordClient;
  
  const guild = client.guilds.cache.get(guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Servidor não encontrado' });
  }
  
  // Apenas o dono pode ver/editar permissões
  if (guild.ownerId !== userId) {
    return res.status(403).json({ error: 'Apenas o dono do servidor pode gerenciar permissões' });
  }
  
  const permissions = loadDashboardPermissions();
  const guildPerms = permissions[guildId] || { allowedUsers: [] };
  
  res.json(guildPerms);
});

app.post('/api/servers/:guildId/permissions', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId } = req.params;
  const userId = req.userId;
  const { allowedUsers } = req.body;
  const client = global.discordClient;
  
  const guild = client.guilds.cache.get(guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Servidor não encontrado' });
  }
  
  // Apenas o dono pode ver/editar permissões
  if (guild.ownerId !== userId) {
    return res.status(403).json({ error: 'Apenas o dono do servidor pode gerenciar permissões' });
  }
  
  const permissions = loadDashboardPermissions();
  permissions[guildId] = { allowedUsers: allowedUsers || [] };
  
  if (!saveDashboardPermissions(permissions)) {
    return res.status(500).json({ error: 'Erro ao salvar permissões' });
  }
  
  console.log(`✅ Permissões atualizadas para servidor ${guildId}`);
  res.json({ success: true, permissions: permissions[guildId] });
});

// ============================================================
// CATEGORIA 1: GERAL (PERFIL DO BOT)
// ============================================================

// Obter perfil do bot para um servidor
app.get('/api/servers/:guildId/bot-profile', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json({
      prefix: guildConfig.prefix,
      botName: guildConfig.botName,
      embedColor: guildConfig.embedColor
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar perfil do bot' });
  }
});

// Atualizar perfil do bot para um servidor
app.post('/api/servers/:guildId/bot-profile', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { prefix, botName, embedColor } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.prefix = prefix || '!';
    guildConfig.botName = botName || '';
    guildConfig.embedColor = embedColor || '#ffffff';
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Perfil do bot atualizado para servidor ${guildId}`);
    res.json({ success: true, profile: { prefix, botName, embedColor } });
  } catch (error) {
    console.error('Erro ao salvar perfil:', error);
    res.status(500).json({ error: 'Erro ao salvar perfil do bot' });
  }
});

// Obter canais de log para um servidor
app.get('/api/servers/:guildId/log-channels', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.logChannels || {});
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar canais de log' });
  }
});

// Atualizar canais de log para um servidor
app.post('/api/servers/:guildId/log-channels', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { logChannels } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.logChannels = logChannels || {};
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Canais de log atualizados para servidor ${guildId}`);
    res.json({ success: true, logChannels: guildConfig.logChannels });
  } catch (error) {
    console.error('Erro ao salvar canais de log:', error);
    res.status(500).json({ error: 'Erro ao salvar canais de log' });
  }
});

// Alias para compatibilidade com frontend (sem hífen)
app.get('/api/servers/:guildId/logchannels', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json({ logChannels: guildConfig.logChannels || {} });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar canais de log' });
  }
});

app.post('/api/servers/:guildId/logchannels', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { logChannels } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.logChannels = logChannels || {};
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Canais de log atualizados para servidor ${guildId}`);
    res.json({ success: true, logChannels: guildConfig.logChannels });
  } catch (error) {
    console.error('Erro ao salvar canais de log:', error);
    res.status(500).json({ error: 'Erro ao salvar canais de log' });
  }
});

// Obter configuração de autorole para um servidor
app.get('/api/servers/:guildId/autorole', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json({ roles: guildConfig.autorole?.roles || [] });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configuração de autorole' });
  }
});

// Atualizar configuração de autorole para um servidor
app.post('/api/servers/:guildId/autorole', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { roles } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.autorole) {
      guildConfig.autorole = {};
    }
    
    guildConfig.autorole.roles = roles || [];
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Autorole atualizado para servidor ${guildId}`);
    res.json({ success: true, roles: guildConfig.autorole.roles });
  } catch (error) {
    console.error('Erro ao salvar autorole:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de autorole' });
  }
});

// ============================================================
// CATEGORIA 2: SEGURANÇA
// ============================================================

// Obter configurações de segurança (por servidor)
app.get('/api/servers/:guildId/security', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.security);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configurações de segurança' });
  }
});

// Atualizar configurações de segurança (por servidor)
app.post('/api/servers/:guildId/security', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { section, config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    // Atualizar seção específica
    guildConfig.security[section] = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Configuração de ${section} atualizada para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.security });
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
    res.status(500).json({ error: 'Erro ao salvar configurações de segurança' });
  }
});

// Obter warns de um usuário
app.get('/api/servers/:guildId/warns/:userId', requireAuth, requireServerAccess, (req, res) => {
  const { guildId, userId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    // Warns agora são armazenados no config do servidor
    if (!guildConfig.warns) {
      guildConfig.warns = {};
    }
    
    res.json({ warns: guildConfig.warns[userId] || [] });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar warns' });
  }
});

// Adicionar warn
app.post('/api/servers/:guildId/warns/:userId', requireAuth, requireServerAccess, (req, res) => {
  const { guildId, userId } = req.params;
  const { reason, moderator } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.warns) {
      guildConfig.warns = {};
    }
    
    if (!guildConfig.warns[userId]) {
      guildConfig.warns[userId] = [];
    }
    
    guildConfig.warns[userId].push({
      id: Date.now().toString(),
      reason: reason || 'Sem motivo especificado',
      moderator: moderator || 'Sistema',
      timestamp: new Date().toISOString()
    });
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar warns' });
    }
    
    console.log(`✅ Warn adicionado para ${userId} no servidor ${guildId}`);
    res.json({ success: true, warns: guildConfig.warns[userId] });
  } catch (error) {
    console.error('Erro ao adicionar warn:', error);
    res.status(500).json({ error: 'Erro ao adicionar warn' });
  }
});

// Remover warn
app.delete('/api/servers/:guildId/warns/:userId/:warnId', requireAuth, requireServerAccess, (req, res) => {
  const { guildId, userId, warnId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.warns || !guildConfig.warns[userId]) {
      return res.status(404).json({ error: 'Usuário não possui warns' });
    }
    
    guildConfig.warns[userId] = guildConfig.warns[userId].filter(w => w.id !== warnId);
    
    if (guildConfig.warns[userId].length === 0) {
      delete guildConfig.warns[userId];
    }
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar warns' });
    }
    
    console.log(`✅ Warn ${warnId} removido de ${userId} no servidor ${guildId}`);
    res.json({ success: true, warns: guildConfig.warns[userId] || [] });
  } catch (error) {
    console.error('Erro ao remover warn:', error);
    res.status(500).json({ error: 'Erro ao remover warn' });
  }
});

// Adicionar usuário à blacklist
app.post('/api/servers/:guildId/blacklist', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId } = req.params;
  const { userId, reason } = req.body;
  
  try {
    const client = global.discordClient;
    const guild = client.guilds.cache.get(guildId);
    
    if (!guild) {
      return res.status(404).json({ error: 'Servidor não encontrado' });
    }
    
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.security.blacklist) {
      guildConfig.security.blacklist = { users: [] };
    }
    
    // Verificar se já está na blacklist
    if (guildConfig.security.blacklist.users.find(u => u.id === userId)) {
      return res.status(400).json({ error: 'Usuário já está na blacklist' });
    }
    
    guildConfig.security.blacklist.users.push({
      id: userId,
      reason: reason || 'Sem motivo especificado',
      addedAt: new Date().toISOString()
    });
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar blacklist' });
    }
    
    // Tentar banir o usuário
    try {
      await guild.members.ban(userId, { reason: `Blacklist: ${reason || 'Sem motivo'}` });
    } catch (error) {
      console.log('⚠️ Não foi possível banir o usuário:', error.message);
    }
    
    console.log(`✅ Usuário ${userId} adicionado à blacklist do servidor ${guildId}`);
    res.json({ success: true, blacklist: guildConfig.security.blacklist });
  } catch (error) {
    console.error('Erro ao adicionar à blacklist:', error);
    res.status(500).json({ error: 'Erro ao adicionar à blacklist' });
  }
});

// Remover usuário da blacklist
app.delete('/api/servers/:guildId/blacklist/:userId', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId, userId } = req.params;
  
  try {
    const client = global.discordClient;
    const guild = client.guilds.cache.get(guildId);
    
    if (!guild) {
      return res.status(404).json({ error: 'Servidor não encontrado' });
    }
    
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.security.blacklist || !guildConfig.security.blacklist.users) {
      return res.status(404).json({ error: 'Blacklist vazia' });
    }
    
    guildConfig.security.blacklist.users = guildConfig.security.blacklist.users.filter(u => u.id !== userId);
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar blacklist' });
    }
    
    // Tentar desbanir o usuário
    try {
      await guild.members.unban(userId, 'Removido da blacklist');
    } catch (error) {
      console.log('⚠️ Não foi possível desbanir o usuário:', error.message);
    }
    
    console.log(`✅ Usuário ${userId} removido da blacklist do servidor ${guildId}`);
    res.json({ success: true, blacklist: guildConfig.security.blacklist });
  } catch (error) {
    console.error('Erro ao remover da blacklist:', error);
    res.status(500).json({ error: 'Erro ao remover da blacklist' });
  }
});

// ============================================================
// CATEGORIA 3: SERVIDOR
// ============================================================
// NOTA: Cada módulo (welcome, captcha, etc) tem seu próprio endpoint específico
// Não há mais endpoint genérico "server-config"

// ============================================================
// WELCOME (Boas-vindas)
// ============================================================

// Obter configuração de Welcome
app.get('/api/servers/:guildId/welcome', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.welcome || {
      enabled: false,
      channelId: '',
      message: 'Bem-vindo(a) {user} ao {server}! 🎉',
      dmEnabled: false,
      dmMessage: 'Olá {user}! Bem-vindo(a) ao {server}! 🎉'
    });
  } catch (error) {
    console.error('Erro ao carregar welcome:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de welcome' });
  }
});

// Atualizar configuração de Welcome
app.post('/api/servers/:guildId/welcome', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.welcome = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Welcome atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.welcome });
  } catch (error) {
    console.error('Erro ao salvar welcome:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de welcome' });
  }
});

// ============================================================
// CAPTCHA
// ============================================================

// Obter configuração de Captcha
app.get('/api/servers/:guildId/captcha', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.captcha || {
      enabled: false,
      channelId: '',
      roleId: '',
      timeout: 300
    });
  } catch (error) {
    console.error('Erro ao carregar captcha:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de captcha' });
  }
});

// Atualizar configuração de Captcha
app.post('/api/servers/:guildId/captcha', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.captcha = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Captcha atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.captcha });
  } catch (error) {
    console.error('Erro ao salvar captcha:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de captcha' });
  }
});

// ============================================================
// TEMP CHANNELS (Canais Temporários)
// ============================================================

// Obter configuração de TempChannels
app.get('/api/servers/:guildId/temp-channels', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.tempChannels || {
      enabled: false,
      creatorChannelId: '',
      categoryId: '',
      channelName: '🔊 {username}\'s channel'
    });
  } catch (error) {
    console.error('Erro ao carregar tempChannels:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de tempChannels' });
  }
});

// Atualizar configuração de TempChannels
app.post('/api/servers/:guildId/temp-channels', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.tempChannels = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ TempChannels atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.tempChannels });
  } catch (error) {
    console.error('Erro ao salvar tempChannels:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de tempChannels' });
  }
});

// ============================================================
// AUTO-MESSAGE (Mensagens Automáticas)
// ============================================================

// Obter configuração de AutoMessage
app.get('/api/servers/:guildId/auto-message', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.autoMessage || {
      messages: []
    });
  } catch (error) {
    console.error('Erro ao carregar autoMessage:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de autoMessage' });
  }
});

// Atualizar configuração de AutoMessage
app.post('/api/servers/:guildId/auto-message', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.autoMessage = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ AutoMessage atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.autoMessage });
  } catch (error) {
    console.error('Erro ao salvar autoMessage:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de autoMessage' });
  }
});

// ============================================================
// AUTO-REACTION (Reações Automáticas)
// ============================================================

// Obter configuração de AutoReaction
app.get('/api/servers/:guildId/auto-reaction', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.autoReaction || {
      rules: []
    });
  } catch (error) {
    console.error('Erro ao carregar autoReaction:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de autoReaction' });
  }
});

// Atualizar configuração de AutoReaction
app.post('/api/servers/:guildId/auto-reaction', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.autoReaction = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ AutoReaction atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.autoReaction });
  } catch (error) {
    console.error('Erro ao salvar autoReaction:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de autoReaction' });
  }
});

// ============================================================
// COUNTERS (Contadores)
// ============================================================

// Obter configuração de Counters
app.get('/api/servers/:guildId/counters', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.counters || {
      channels: []
    });
  } catch (error) {
    console.error('Erro ao carregar counters:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de counters' });
  }
});

// Atualizar configuração de Counters
app.post('/api/servers/:guildId/counters', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.counters = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Counters atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.counters });
  } catch (error) {
    console.error('Erro ao salvar counters:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de counters' });
  }
});

// ============================================================
// INVITE TRACKER (Rastreador de Convites)
// ============================================================

// Obter configuração de InviteTracker
app.get('/api/servers/:guildId/invite-tracker', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.inviteTracker || {
      enabled: false,
      announceChannelId: ''
    });
  } catch (error) {
    console.error('Erro ao carregar inviteTracker:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de inviteTracker' });
  }
});

// Atualizar configuração de InviteTracker
app.post('/api/servers/:guildId/invite-tracker', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.inviteTracker = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ InviteTracker atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.inviteTracker });
  } catch (error) {
    console.error('Erro ao salvar inviteTracker:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de inviteTracker' });
  }
});

// ============================================================
// AUTO REACTION (Reações Automáticas)
// ============================================================

// Obter configuração de AutoReaction
app.get('/api/servers/:guildId/auto-reaction', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.autoReaction || {
      rules: []
    });
  } catch (error) {
    console.error('Erro ao carregar autoReaction:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de autoReaction' });
  }
});

// Atualizar configuração de AutoReaction
app.post('/api/servers/:guildId/auto-reaction', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.autoReaction = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ AutoReaction atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.autoReaction });
  } catch (error) {
    console.error('Erro ao salvar autoReaction:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de autoReaction' });
  }
});

// ============================================================
// AUTO MESSAGE (Mensagens Automáticas)
// ============================================================

// Obter configuração de AutoMessage
app.get('/api/servers/:guildId/auto-message', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.autoMessage || {
      messages: []
    });
  } catch (error) {
    console.error('Erro ao carregar autoMessage:', error);
    res.status(500).json({ error: 'Erro ao carregar configuração de autoMessage' });
  }
});

// Atualizar configuração de AutoMessage
app.post('/api/servers/:guildId/auto-message', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const config = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    guildConfig.autoMessage = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ AutoMessage atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.autoMessage });
  } catch (error) {
    console.error('Erro ao salvar autoMessage:', error);
    res.status(500).json({ error: 'Erro ao salvar configuração de autoMessage' });
  }
});

// Obter estatísticas de convites
app.get('/api/servers/:guildId/invite-stats', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    // Invites agora são armazenados no config do servidor
    if (!guildConfig.invites) {
      guildConfig.invites = {};
    }
    
    // Contar convites por inviter
    const inviterStats = {};
    Object.values(guildConfig.invites).forEach(invite => {
      if (!inviterStats[invite.inviterId]) {
        inviterStats[invite.inviterId] = 0;
      }
      inviterStats[invite.inviterId]++;
    });
    
    res.json({ invites: guildConfig.invites, stats: inviterStats });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar estatísticas de convites' });
  }
});

// Testar mensagem de boas-vindas
app.post('/api/servers/:guildId/test-welcome', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId } = req.params;
  const { message, channelId } = req.body;
  
  try {
    const client = global.discordClient;
    const guild = client.guilds.cache.get(guildId);
    
    if (!guild) {
      return res.status(404).json({ error: 'Servidor não encontrado' });
    }
    
    const channel = guild.channels.cache.get(channelId);
    if (!channel) {
      return res.status(404).json({ error: 'Canal não encontrado' });
    }
    
    // Enviar mensagem de teste
    const testMessage = message
      .replace(/{user}/g, '<@123456789>')
      .replace(/{username}/g, 'TestUser')
      .replace(/{server}/g, guild.name)
      .replace(/{memberCount}/g, guild.memberCount.toString());
    
    await channel.send({
      content: `**[TESTE]** ${testMessage}`,
      allowedMentions: { parse: [] }
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Erro ao testar mensagem:', error);
    res.status(500).json({ error: 'Erro ao enviar mensagem de teste' });
  }
});

// ============================================================
// CATEGORIA 4: TICKETS
// ============================================================

// Obter configurações de tickets
app.get('/api/servers/:guildId/tickets', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.tickets || {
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
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configurações de tickets' });
  }
});

// Atualizar configurações gerais de tickets
app.post('/api/servers/:guildId/tickets/general', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.tickets) {
      guildConfig.tickets = {};
    }
    
    guildConfig.tickets.general = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Configurações gerais de tickets atualizadas para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.tickets });
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
    res.status(500).json({ error: 'Erro ao salvar configurações de tickets' });
  }
});

// Criar painel de ticket
app.post('/api/servers/:guildId/tickets/panels', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId } = req.params;
  const { name, channelId, type, options } = req.body;
  
  try {
    const client = global.discordClient;
    const guild = client.guilds.cache.get(guildId);
    
    if (!guild) {
      return res.status(404).json({ error: 'Servidor não encontrado' });
    }
    
    const channel = guild.channels.cache.get(channelId);
    if (!channel) {
      return res.status(404).json({ error: 'Canal não encontrado' });
    }
    
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.tickets) {
      guildConfig.tickets = { panels: [] };
    }
    
    if (!guildConfig.tickets.panels) {
      guildConfig.tickets.panels = [];
    }
    
    const panelId = Date.now().toString();
    const panel = {
      id: panelId,
      name,
      channelId,
      type,
      options: options || [],
      messageId: null
    };
    
    guildConfig.tickets.panels.push(panel);
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar painel' });
    }
    
    // Enviar mensagem do painel
    const { ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
    
    let components = [];
    if (type === 'button') {
      const button = new ButtonBuilder()
        .setCustomId(`ticket_create_${panelId}`)
        .setLabel('Abrir Ticket')
        .setEmoji('🎫')
        .setStyle(ButtonStyle.Primary);
      
      components.push(new ActionRowBuilder().addComponents(button));
    }
    
    const message = await channel.send({
      content: `🎫 **${name}**\n\nClique no botão abaixo para abrir um ticket!`,
      components
    });
    
    // Salvar ID da mensagem
    panel.messageId = message.id;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar ID da mensagem' });
    }
    
    console.log(`✅ Painel de ticket criado: ${name} no servidor ${guildId}`);
    res.json({ success: true, panel });
  } catch (error) {
    console.error('Erro ao criar painel:', error);
    res.status(500).json({ error: 'Erro ao criar painel de ticket' });
  }
});

// Deletar painel de ticket
app.delete('/api/servers/:guildId/tickets/panels/:panelId', requireAuth, requireServerAccess, async (req, res) => {
  const { guildId, panelId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.tickets || !guildConfig.tickets.panels) {
      return res.status(404).json({ error: 'Nenhum painel encontrado' });
    }
    
    const panel = guildConfig.tickets.panels.find(p => p.id === panelId);
    if (!panel) {
      return res.status(404).json({ error: 'Painel não encontrado' });
    }
    
    // Tentar deletar mensagem
    const client = global.discordClient;
    const guild = client.guilds.cache.get(guildId);
    if (guild && panel.channelId && panel.messageId) {
      const channel = guild.channels.cache.get(panel.channelId);
      if (channel) {
        try {
          const message = await channel.messages.fetch(panel.messageId);
          await message.delete();
        } catch (error) {
          console.log('⚠️ Não foi possível deletar mensagem do painel');
        }
      }
    }
    
    // Remover painel
    guildConfig.tickets.panels = guildConfig.tickets.panels.filter(p => p.id !== panelId);
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Painel de ticket deletado: ${panelId} do servidor ${guildId}`);
    res.json({ success: true });
  } catch (error) {
    console.error('Erro ao deletar painel:', error);
    res.status(500).json({ error: 'Erro ao deletar painel' });
  }
});

// Obter tickets ativos
app.get('/api/servers/:guildId/tickets/active', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    // Tickets ativos agora são armazenados no config do servidor
    if (!guildConfig.activeTickets) {
      guildConfig.activeTickets = {};
    }
    
    const client = global.discordClient;
    const guild = client.guilds.cache.get(guildId);
    
    if (!guild) {
      return res.json({ tickets: [] });
    }
    
    const tickets = [];
    for (const [channelId, ticketData] of Object.entries(guildConfig.activeTickets)) {
      const channel = guild.channels.cache.get(channelId);
      if (channel) {
        tickets.push({
          channelId,
          channelName: channel.name,
          ...ticketData
        });
      }
    }
    
    res.json({ tickets });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar tickets ativos' });
  }
});

// Obter avaliações
app.get('/api/servers/:guildId/tickets/ratings', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    // Avaliações agora são armazenadas no config do servidor
    if (!guildConfig.ticketRatings) {
      guildConfig.ticketRatings = {};
    }
    
    const ratings = Object.values(guildConfig.ticketRatings);
    
    // Calcular estatísticas
    const total = ratings.length;
    const sum = ratings.reduce((acc, r) => acc + r.rating, 0);
    const average = total > 0 ? (sum / total).toFixed(2) : 0;
    
    // Contar por staff
    const staffStats = {};
    ratings.forEach(r => {
      if (r.staffId) {
        if (!staffStats[r.staffId]) {
          staffStats[r.staffId] = { total: 0, sum: 0 };
        }
        staffStats[r.staffId].total++;
        staffStats[r.staffId].sum += r.rating;
      }
    });
    
    res.json({ 
      ratings: ratings.slice(-20), // Últimas 20
      stats: { 
        average, 
        total,
        staffStats
      } 
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar avaliações' });
  }
});

// Atualizar configurações de avaliações
app.post('/api/servers/:guildId/tickets/ratings', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.tickets) {
      guildConfig.tickets = {};
    }
    
    guildConfig.tickets.ratings = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar configuração' });
    }
    
    console.log(`✅ Configurações de avaliações atualizadas para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.tickets });
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
    res.status(500).json({ error: 'Erro ao salvar configurações de avaliações' });
  }
});

// ============================================================
// CATEGORIAS 5, 6, 7, 8: COMUNIDADE, ENTRETENIMENTO, VIP, FERRAMENTAS
// ============================================================

// Obter configurações de comunidade
app.get('/api/servers/:guildId/community', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.community || {
      suggestions: { enabled: false, channelId: '', approvedChannelId: '', reviewRoleId: '' },
      giveaways: { active: [] },
      forms: { forms: [] },
      verification: { enabled: false, channelId: '', roleId: '', method: 'button' }
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configurações' });
  }
});

// Atualizar configurações de comunidade
app.post('/api/servers/:guildId/community', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { section, config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.community) {
      guildConfig.community = {};
    }
    
    guildConfig.community[section] = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar' });
    }
    
    console.log(`✅ ${section} atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.community });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao salvar' });
  }
});

// Obter configurações de entretenimento
app.get('/api/servers/:guildId/entertainment', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.entertainment || {
      social: {
        instagram: { enabled: false, channelId: '' },
        twitter: { enabled: false, channelId: '' },
        tellonym: { enabled: false, channelId: '' }
      },
      games: {
        match: { enabled: false, channelId: '' },
        orfanato: { enabled: false, channelId: '' }
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configurações' });
  }
});

// Atualizar configurações de entretenimento
app.post('/api/servers/:guildId/entertainment', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { section, config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.entertainment) {
      guildConfig.entertainment = {};
    }
    
    guildConfig.entertainment[section] = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar' });
    }
    
    console.log(`✅ ${section} atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.entertainment });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao salvar' });
  }
});

// Obter configurações de VIP
app.get('/api/servers/:guildId/vip', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.vip || {
      vip: { enabled: false, roleId: '', duration: 30 },
      vipFamily: { enabled: false, roleId: '', categoryId: '', maxMembers: 5 },
      economy: { enabled: false, currencyName: 'Coins', currencyEmoji: '💰', dailyAmount: 100 }
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configurações' });
  }
});

// Atualizar configurações de VIP
app.post('/api/servers/:guildId/vip', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { section, config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.vip) {
      guildConfig.vip = {};
    }
    
    guildConfig.vip[section] = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar' });
    }
    
    console.log(`✅ ${section} atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.vip });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao salvar' });
  }
});

// Obter configurações de ferramentas
app.get('/api/servers/:guildId/tools', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    res.json(guildConfig.tools || {
      embedMaker: { enabled: true },
      clone: { enabled: false },
      recorder: { enabled: false },
      usernameGen: { enabled: false }
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar configurações' });
  }
});

// Atualizar configurações de ferramentas
app.post('/api/servers/:guildId/tools', requireAuth, requireServerAccess, (req, res) => {
  const { guildId } = req.params;
  const { section, config } = req.body;
  
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }
    
    if (!guildConfig.tools) {
      guildConfig.tools = {};
    }
    
    guildConfig.tools[section] = config;
    
    if (!configManager.saveGuildConfig(guildId, guildConfig)) {
      return res.status(500).json({ error: 'Erro ao salvar' });
    }
    
    console.log(`✅ ${section} atualizado para servidor ${guildId}`);
    res.json({ success: true, config: guildConfig.tools });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao salvar' });
  }
});

// ============================================================
// PÁGINAS HTML
// ============================================================

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.get('/server/:guildId', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'server.html'));
});

// Rota /docs removida: docs.html não existe

// ============================================================
// INICIAR SERVIDOR
// ============================================================

const PORT = process.env.DASHBOARD_PORT || 3000;

// Apenas iniciar se executado diretamente (não quando importado)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🌐 Dashboard rodando em http://localhost:${PORT}`);
  });
}

// Exportar app para uso no index.js
module.exports = { app };
