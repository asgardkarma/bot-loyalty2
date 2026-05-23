// Handler principal do sistema anti-spam
const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const CONFIG = require('./config');
const { normalizeText } = require('./utils');
const { analyzeMessage } = require('./detector');
const { checkFlood } = require('./floodTracker');

// Verificar se membro está isento do anti-spam
function isExempt(member) {
  // Administradores são isentos
  if (member.permissions.has('Administrator')) return true;
  
  // Verificar cargos isentos
  const exemptRoleIds = CONFIG.exemptRoleIds || [];
  return member.roles.cache.some(role => exemptRoleIds.includes(role.id));
}

// Logs de ações de spam
async function logSpamAction(guild, message, reasons, score) {
  const logChannelId = require('../../config.json').logChannels?.spam;
  if (!logChannelId) return;

  const logChannel = guild.channels.cache.get(logChannelId);
  if (!logChannel) return;

  try {
    const container = new ContainerBuilder();
    
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**🚨 SPAM DETECTADO**\n\n` +
        `👤 **Usuário:** <@${message.author.id}>\n` +
        `📝 **ID:** ${message.author.id}\n` +
        `📍 **Canal:** <#${message.channel.id}>\n` +
        `⚠️ **Score:** ${score}/100\n` +
        `🗑️ **Ação:** Mensagem deletada\n\n` +
        `**Motivos:**\n${reasons.map(r => `• ${r}`).join('\n')}\n\n` +
        `**Mensagem:**\n${message.content.substring(0, 500)}${message.content.length > 500 ? '...' : ''}`
      )
    );

    await logChannel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  } catch (err) {
    console.log(`[ERRO] Falha ao enviar log de spam: ${err}`);
  }
}

// Handler principal de mensagens
async function handleAntiSpam(message) {
  // Ignorar bots
  if (message.author.bot) return;

  // Apenas no servidor configurado
  if (message.guild?.id !== CONFIG.guildId) return;

  // Sistema desabilitado
  if (!CONFIG.enabled) return;

  // Buscar membro
  const member = message.guild.members.cache.get(message.author.id);
  if (!member) return;

  // Verificar isenção (admin ou cargo isento)
  if (isExempt(member)) return;

  // Normalizar conteúdo
  const normalizedContent = normalizeText(message.content);

  // 1. Verificar flood
  const [isFlood, floodReason] = checkFlood(
    message.guild.id,
    message.author.id,
    message.channel.id,
    message.content,
    normalizedContent
  );

  // 2. Análise de padrões de spam
  const [score, reasons] = analyzeMessage(message, normalizedContent);

  // Detectar spam
  const spamDetected = isFlood || score >= CONFIG.score_threshold;

  if (spamDetected) {
    // Adicionar motivo de flood se detectado
    if (isFlood) {
      reasons.unshift(`Flood: ${floodReason}`);
    }

    // Deletar mensagem
    try {
      await message.delete();
    } catch (err) {
      console.log(`[AVISO] Não foi possível deletar mensagem: ${err}`);
    }

    // Enviar aviso temporário
    try {
      await message.channel.send({
        content: `<@${message.author.id}> sua mensagem foi removida por violar as regras do servidor.`,
        allowedMentions: { parse: [] }
      }).then(msg => {
        setTimeout(() => msg.delete().catch(() => {}), 8000);
      });
    } catch (err) {
      // Ignorar se não conseguir enviar
    }

    // Log
    await logSpamAction(message.guild, message, reasons, Math.max(score, isFlood ? 85 : 0));

    // Console
    console.log(
      `[SPAM] ${message.author.tag} | Score: ${Math.max(score, isFlood ? 85 : 0)} | ${reasons.join(', ')}`
    );
  }
}

module.exports = {
  handleAntiSpam,
};
