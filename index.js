require('dotenv').config();

const { Client, GatewayIntentBits, Partials, Collection, Options } = require('discord.js');
const fs   = require('fs');
const path = require('path');

const configManager   = require('./utils/configManager');
const memoryOptimizer = require('./utils/memoryOptimizer');

// ─── Handlers de interação ────────────────────────────────────────────────────
const serverSetup      = require('./setupServer');
const menuHandler      = require('./handlers/menuHandler');
const ticketHandler    = require('./handlers/ticketHandler');
const autoroleHandler  = require('./handlers/autoroleHandler');
const permgrolesHandler = require('./handlers/permgrolesHandler');
const permrolesHandler  = require('./handlers/permrolesHandler');
const grolesHandler    = require('./handlers/grolesHandler');

// ─── Módulos de segurança ─────────────────────────────────────────────────────
const { handleAntiSpam } = require('./modules/antispam/handler');
const antiLink           = require('./modules/security/antiLink');
const captchaModule      = require('./modules/captcha');

// ─── Cliente Discord ──────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember, Partials.User],
  sweepers: {
    messages:     { interval: 300, lifetime: 1800 },
    users:        { interval: 300, filter: () => u => u.bot && u.id !== client.user?.id },
    guildMembers: { interval: 600, filter: () => m => m.id !== client.user?.id },
    threadMembers:{ interval: 600, filter: () => () => true },
  },
  makeCache: Options.cacheWithLimits({
    MessageManager:    100,
    ThreadManager:     50,
    GuildMemberManager:{ maxSize: 200, keepOverLimit: m => m.id === client.user?.id },
    UserManager:       { maxSize: 200, keepOverLimit: u => u.id === client.user?.id },
    PresenceManager:   0,
    ReactionManager:   0,
    ReactionUserManager: 0,
    GuildBanManager:   0,
    GuildInviteManager: 0,
    GuildScheduledEventManager: 0,
    GuildStickerManager: 0,
    StageInstanceManager: 0,
    VoiceStateManager: 0,
  }),
});

client.commands = new Collection();

// ─── Carregar módulos de log ──────────────────────────────────────────────────
function loadLogModules() {
  const modulesPath = path.join(__dirname, 'modules');
  for (const file of fs.readdirSync(modulesPath).filter(f => f.endsWith('.js'))) {
    const mod = require(path.join(modulesPath, file));
    if (mod.name) {
      client.on(mod.name, (...args) => mod.execute(...args));
      console.log(`✅ Evento carregado: ${mod.name} (${file})`);
    }
    for (const key of Object.keys(mod)) {
      if (key !== 'name' && key !== 'execute' && typeof mod[key] === 'object' && mod[key]?.name) {
        client.on(mod[key].name, (...args) => mod[key].execute(...args));
        console.log(`✅ Evento adicional carregado: ${mod[key].name} (${file})`);
      }
    }
  }
}

// ─── Carregar comandos ────────────────────────────────────────────────────────
function loadCommands() {
  const commandsPath = path.join(__dirname, 'commands');
  if (!fs.existsSync(commandsPath)) { fs.mkdirSync(commandsPath); return; }
  for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
    const cmd = require(path.join(commandsPath, file));
    if ('name' in cmd && 'execute' in cmd) {
      client.commands.set(cmd.name, cmd);
      console.log(`✅ Comando carregado: ${cmd.name}`);
    }
  }
}

// ─── Captcha ──────────────────────────────────────────────────────────────────
captchaModule(client);

// ─── messageCreate: segurança + comandos ─────────────────────────────────────
client.on('messageCreate', async message => {
  if (message.author.bot) return;

  // Segurança
  try {
    await handleAntiSpam(message);
    if (message.guild) await antiLink.handleMessage(message);
  } catch (err) {
    console.error('Erro no sistema de segurança:', err);
  }

  // Comandos
  if (!message.guild) return;
  const prefix = configManager.getPrefix(message.guild.id);
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const commandName = args.shift().toLowerCase();
  const command = client.commands.get(commandName);
  if (!command) return;

  try {
    await command.execute(message, args);
  } catch (err) {
    console.error(`Erro ao executar comando ${commandName}:`, err);
    await message.reply('❌ Houve um erro ao executar este comando!');
  }
});

// ─── interactionCreate: delega para handlers ──────────────────────────────────
client.on('interactionCreate', async interaction => {
  if (!interaction.isButton()) return;

  try {
    // Ordem: setup → menu → tickets → autorole → permgroles → permroles → groles
    if (await serverSetup.handleInteraction(interaction)) return;
    if (await menuHandler.handle(interaction))            return;
    if (await ticketHandler.handle(interaction))          return;
    if (await autoroleHandler.handle(interaction))        return;
    if (await permgrolesHandler.handle(interaction))      return;
    if (await permrolesHandler.handle(interaction))       return;
    if (await grolesHandler.handle(interaction))          return;
  } catch (err) {
    console.error('Erro ao processar interação:', err);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: '❌ Ocorreu um erro ao processar esta ação!', ephemeral: true });
    }
  }
});

// ─── clientReady ─────────────────────────────────────────────────────────────
client.once('clientReady', () => {
  console.log('╔════════════════════════════════════════╗');
  console.log('║   🤖 BOT DE LOGS DISCORD ONLINE! 🤖   ║');
  console.log('╚════════════════════════════════════════╝');
  console.log(`📊 Logado como: ${client.user.tag}`);
  console.log(`🆔 ID do Bot: ${client.user.id}`);
  console.log(`🌐 Servidores: ${client.guilds.cache.size}`);
  console.log(`⚙️ Prefixo padrão: ! (configurável por servidor)`);
  console.log('════════════════════════════════════════');
  client.guilds.cache.forEach(guild => {
    const cfg = configManager.getGuildConfig(guild.id);
    console.log(`  ✅ ${guild.name} (Prefixo: ${cfg.prefix})`);

    // Restaurar nickname personalizado se configurado
    if (cfg.botName && guild.members.me) {
      guild.members.me.setNickname(cfg.botName).catch(err =>
        console.warn(`⚠️ Não foi possível restaurar nickname em ${guild.name}:`, err.message)
      );
    }
  });
  console.log('════════════════════════════════════════');

  memoryOptimizer.startMonitoring();
  const stats = memoryOptimizer.getStats();
  console.log(`💾 Memória inicial: ${stats.heapUsed}MB / ${stats.rss}MB total`);
});

// ─── guildCreate ─────────────────────────────────────────────────────────────
client.on('guildCreate', async guild => {
  console.log(`\n🎉 Bot adicionado ao servidor: ${guild.name} (${guild.id})`);
  let inviterId = guild.ownerId;
  try {
    const logs = await guild.fetchAuditLogs({ type: 28, limit: 1 });
    const entry = logs.entries.first();
    if (entry?.executor) inviterId = entry.executor.id;
  } catch (_) {}
  await serverSetup.setupServer(guild, inviterId);
});

// ─── Inicialização ────────────────────────────────────────────────────────────
loadLogModules();
loadCommands();

global.discordClient = client;

try {
  const { app } = require('./dashboard/server-simple');
  const PORT = process.env.DASHBOARD_PORT || 3000;
  app.listen(PORT, () => {
    console.log(`📊 Dashboard disponível em http://localhost:${PORT}`);
    console.log(`🔐 Auth: senha do .env (DASHBOARD_PASSWORD)`);
  });
} catch (err) {
  console.log('⚠️ Dashboard não iniciado:', err.message);
}

client.login(process.env.DISCORD_TOKEN);
