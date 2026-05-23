/**
 * Sistema de pré-configuração automática do servidor
 *
 * Fluxo ao entrar num servidor:
 *  1. Manda mensagem marcando quem adicionou o bot
 *  2. Pergunta se quer o sistema de tickets (Sim / Não)
 *  3. Se Sim → pede um separador personalizado para os canais de log
 *     (o usuário digita qualquer texto; se não digitar nada e clicar em
 *      Continuar, usa o padrão com emojis)
 *  4. Executa o setup: cria categoria, canais de log e salva no JSON da guild
 */

const {
  ChannelType,
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');

const configManager = require('./utils/configManager');

// ─── Estado temporário do fluxo de setup (em memória) ────────────────────────
// Chave: guildId  →  { inviterId, channelId, messageId, wantsTickets, separator, step }
const setupSessions = new Map();

// Timeout de 10 minutos para abandonar sessões sem resposta
const SESSION_TTL = 10 * 60 * 1000;

// ─── Tipos de canais de log ───────────────────────────────────────────────────
const LOG_TYPES = [
  { emoji: '📝', name: 'canais',      key: 'channelsUpdate' },
  { emoji: '🎭', name: 'cargos',      key: 'rolesUpdate'    },
  { emoji: '👥', name: 'membros',     key: 'membersUpdate'  },
  { emoji: '💬', name: 'mensagens',   key: 'messageLogs'    },
  { emoji: '🔨', name: 'banimentos',  key: 'banLogs'        },
  { emoji: '🎤', name: 'voz',         key: 'voiceLogs'      },
  { emoji: '🔇', name: 'mutes',       key: 'muteLogs'       },
  { emoji: '⚠️', name: 'spam',        key: 'spam'           },
  { emoji: '🖥️', name: 'servidor',    key: 'serverUpdate'   },
  { emoji: '⚖️', name: 'moderacao',   key: 'moderation'     },
  { emoji: '😀', name: 'emojis',      key: 'emoji'          },
  { emoji: '🎨', name: 'stickers',    key: 'sticker'        },
  { emoji: '📌', name: 'pins',        key: 'pin'            },
  { emoji: '🔗', name: 'convites',    key: 'invite'         },
  { emoji: '❤️', name: 'reacoes',     key: 'reaction'       },
  { emoji: '🔌', name: 'integracoes', key: 'integration'    },
  { emoji: '📅', name: 'eventos',     key: 'event'          },
  { emoji: '🧵', name: 'threads',     key: 'thread'         },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Monta o nome do canal de log.
 * Se o separador for fornecido, usa ele entre o emoji e o nome.
 * Padrão: "📝-canais"   |   Customizado: "📝 ┃ canais"
 */
function buildChannelName(logType, separator) {
  const sep = separator ? separator.trim() : '-';
  return `${logType.emoji}${sep}${logType.name}`;
}

/**
 * Encontra o primeiro canal de texto onde o bot pode falar.
 */
function findTextChannel(guild) {
  return guild.channels.cache.find(
    ch =>
      ch.type === ChannelType.GuildText &&
      ch.permissionsFor(guild.members.me).has([
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ViewChannel,
      ])
  );
}

// ─── Passo 1: Mensagem inicial ────────────────────────────────────────────────

async function sendInitialMessage(guild, inviterId) {
  const channel = findTextChannel(guild);
  if (!channel) {
    console.warn(`⚠️  [${guild.name}] Nenhum canal disponível para setup`);
    return;
  }

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `👋 Olá <@${inviterId}>! Obrigado por adicionar o **Seallz System** ao servidor **${guild.name}**.\n\n` +
      `Vou configurar tudo automaticamente. Antes de começar, tenho uma pergunta:\n\n` +
      `**Deseja ativar o sistema de Tickets?**\n` +
      `> Cria canais e painéis de atendimento para os membros do servidor.`
    )
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`setup_tickets_yes_${guild.id}`)
      .setLabel('✅  Sim, quero Tickets')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`setup_tickets_no_${guild.id}`)
      .setLabel('❌  Não')
      .setStyle(ButtonStyle.Secondary)
  );

  const msg = await channel.send({
    components: [container, row],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { users: [inviterId] },
  });

  // Registrar sessão
  setupSessions.set(guild.id, {
    inviterId,
    channelId: channel.id,
    messageId: msg.id,
    wantsTickets: false,
    separator: null,
    step: 'awaiting_tickets_answer',
    expiresAt: Date.now() + SESSION_TTL,
  });

  console.log(`📋 [${guild.name}] Setup iniciado — aguardando resposta de <@${inviterId}>`);
}

// ─── Passo 2a: Usuário clicou "Sim" ──────────────────────────────────────────

async function handleTicketsYes(interaction, guildId) {
  const session = setupSessions.get(guildId);
  if (!session) return;

  // Só quem adicionou o bot pode responder
  if (interaction.user.id !== session.inviterId) {
    return interaction.reply({
      content: '⚠️ Apenas quem adicionou o bot pode configurar o setup.',
      flags: 64,
    });
  }

  session.wantsTickets = true;
  session.step = 'awaiting_separator';
  session.expiresAt = Date.now() + SESSION_TTL;

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `✅ **Sistema de Tickets ativado!**\n\n` +
      `Agora, **envie o separador** que deseja usar nos nomes dos canais de log.\n\n` +
      `**Exemplos:**\n` +
      `> \`┃\`  →  📝 ┃ canais\n` +
      `> \`•\`  →  📝 • canais\n` +
      `> \`|\`  →  📝 | canais\n\n` +
      `Se não enviar nada e clicar em **Continuar**, será usado o padrão \`-\`\n` +
      `> \`-\`  →  📝-canais`
    )
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`setup_continue_${guildId}`)
      .setLabel('▶️  Continuar')
      .setStyle(ButtonStyle.Primary)
  );

  await interaction.update({
    components: [container, row],
    flags: MessageFlags.IsComponentsV2,
  });
}

// ─── Passo 2b: Usuário clicou "Não" ──────────────────────────────────────────

async function handleTicketsNo(interaction, guildId) {
  const session = setupSessions.get(guildId);
  if (!session) return;

  if (interaction.user.id !== session.inviterId) {
    return interaction.reply({
      content: '⚠️ Apenas quem adicionou o bot pode configurar o setup.',
      flags: 64,
    });
  }

  session.wantsTickets = false;
  session.step = 'running';

  await interaction.update({
    components: [
      new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent('⏳ Configurando o servidor, aguarde...')
      ),
    ],
    flags: MessageFlags.IsComponentsV2,
  });

  await runSetup(interaction.guild, session);
}

// ─── Passo 3: Usuário clicou "Continuar" (após etapa do separador) ────────────

async function handleContinue(interaction, guildId) {
  const session = setupSessions.get(guildId);
  if (!session) return;

  if (interaction.user.id !== session.inviterId) {
    return interaction.reply({
      content: '⚠️ Apenas quem adicionou o bot pode configurar o setup.',
      flags: 64,
    });
  }

  session.step = 'running';

  // Coletar última mensagem do inviter no canal (o separador digitado)
  const channel = interaction.channel;
  const messages = await channel.messages.fetch({ limit: 20 });
  const separatorMsg = messages.find(
    m => m.author.id === session.inviterId && m.id !== session.messageId
  );

  if (separatorMsg && separatorMsg.content.trim()) {
    session.separator = separatorMsg.content.trim();
    // Deletar a mensagem do separador para não poluir o canal
    await separatorMsg.delete().catch(() => {});
  }

  await interaction.update({
    components: [
      new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent('⏳ Configurando o servidor, aguarde...')
      ),
    ],
    flags: MessageFlags.IsComponentsV2,
  });

  await runSetup(interaction.guild, session);
}

// ─── Execução do setup ────────────────────────────────────────────────────────

async function runSetup(guild, session) {
  console.log(`\n🔧 [${guild.name}] Executando setup...`);

  try {
    // 1. Criar categoria de logs
    const logsCategory = await createLogsCategory(guild);

    // 2. Criar canais de log (com separador customizado ou padrão)
    const logChannels = await createLogChannels(guild, logsCategory, session.separator);

    // 3. Salvar na config da guild
    await updateConfig(guild.id, logChannels, session.wantsTickets);

    // 4. Enviar mensagem de conclusão
    await sendCompletionMessage(guild, session);

    setupSessions.delete(guild.id);
    console.log(`✅ [${guild.name}] Setup concluído\n`);
  } catch (err) {
    console.error(`❌ [${guild.name}] Erro no setup:`, err);
    setupSessions.delete(guild.id);
  }
}

// ─── Criação de canais ────────────────────────────────────────────────────────

async function createLogsCategory(guild) {
  let category = guild.channels.cache.find(
    ch => ch.type === ChannelType.GuildCategory && ch.name === '📋 LOGS'
  );

  if (!category) {
    category = await guild.channels.create({
      name: '📋 LOGS',
      type: ChannelType.GuildCategory,
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: guild.members.me.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        },
      ],
    });
    console.log('  ✅ Categoria de logs criada');
  }

  return category;
}

async function createLogChannels(guild, category, separator) {
  const channels = {};

  for (const logType of LOG_TYPES) {
    const channelName = buildChannelName(logType, separator);

    let channel = guild.channels.cache.find(
      ch => ch.parentId === category.id && ch.name === channelName
    );

    if (!channel) {
      channel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: [
          { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          {
            id: guild.members.me.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
          },
        ],
      });
      console.log(`  ✅ Canal criado: ${channelName}`);
    }

    channels[logType.key] = channel.id;
  }

  return channels;
}

// ─── Persistência ─────────────────────────────────────────────────────────────

async function updateConfig(guildId, logChannels, wantsTickets) {
  const config = configManager.getGuildConfig(guildId) || {};

  config.guildId  = guildId;
  config.prefix   = config.prefix || '!';
  config.logChannels = logChannels;

  // Ativar tickets se o usuário quis
  if (wantsTickets) {
    if (!config.tickets) config.tickets = {};
    if (!config.tickets.general) config.tickets.general = {};
    config.tickets.general.enabled = true;
  }

  configManager.saveGuildConfig(guildId, config);
  console.log('  ✅ Config da guild salva');
}

// ─── Mensagem de conclusão ────────────────────────────────────────────────────

async function sendCompletionMessage(guild, session) {
  const channel = guild.channels.cache.get(session.channelId);
  if (!channel) return;

  const sep = session.separator || '-';
  const ticketsStatus = session.wantsTickets ? '✅ Ativado' : '❌ Desativado';

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `✅ **Configuração concluída para ${guild.name}!**\n\n` +
      `**📋 Resumo:**\n` +
      `• 18 canais de log criados com separador \`${sep}\`\n` +
      `• Sistema de Tickets: ${ticketsStatus}\n\n` +
      `**🚀 Próximos passos:**\n` +
      `• Use \`!menu\` para ver todos os comandos\n` +
      `• Acesse o dashboard para configurar funcionalidades avançadas`
    )
  );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  });
}

// ─── Handler de interações (chamado pelo index.js) ────────────────────────────

/**
 * Retorna true se a interação foi tratada por este módulo.
 */
async function handleInteraction(interaction) {
  if (!interaction.isButton()) return false;

  const { customId, guild } = interaction;
  if (!guild) return false;

  // setup_tickets_yes_<guildId>
  if (customId.startsWith('setup_tickets_yes_')) {
    const guildId = customId.replace('setup_tickets_yes_', '');
    await handleTicketsYes(interaction, guildId);
    return true;
  }

  // setup_tickets_no_<guildId>
  if (customId.startsWith('setup_tickets_no_')) {
    const guildId = customId.replace('setup_tickets_no_', '');
    await handleTicketsNo(interaction, guildId);
    return true;
  }

  // setup_continue_<guildId>
  if (customId.startsWith('setup_continue_')) {
    const guildId = customId.replace('setup_continue_', '');
    await handleContinue(interaction, guildId);
    return true;
  }

  return false;
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  setupServer: sendInitialMessage,   // chamado no guildCreate
  handleInteraction,                 // chamado no interactionCreate
  setupSessions,                     // exposto para debug se necessário
};
