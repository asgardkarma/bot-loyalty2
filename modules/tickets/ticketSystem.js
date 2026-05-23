const { 
  ChannelType, 
  PermissionFlagsBits,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder
} = require('discord.js');
const configManager = require('../../utils/configManager');

function getConfig(guildId) {
  const guildConfig = configManager.getGuildConfig(guildId);
  if (!guildConfig) return null;
  return guildConfig.tickets;
}

function saveActiveTicket(guildId, channelId, data) {
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) return;
    
    if (!guildConfig.activeTickets) {
      guildConfig.activeTickets = {};
    }
    
    guildConfig.activeTickets[channelId] = data;
    configManager.saveGuildConfig(guildId, guildConfig);
  } catch (error) {
    console.error('Erro ao salvar ticket ativo:', error);
  }
}

function getActiveTicket(guildId, channelId) {
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig || !guildConfig.activeTickets) return null;
    
    return guildConfig.activeTickets[channelId] || null;
  } catch (error) {
    console.error('Erro ao buscar ticket ativo:', error);
    return null;
  }
}

function removeActiveTicket(guildId, channelId) {
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig || !guildConfig.activeTickets) return;
    
    delete guildConfig.activeTickets[channelId];
    configManager.saveGuildConfig(guildId, guildConfig);
  } catch (error) {
    console.error('Erro ao remover ticket ativo:', error);
  }
}

function saveRating(guildId, ticketId, rating) {
  try {
    const guildConfig = configManager.getGuildConfig(guildId);
    if (!guildConfig) return;
    
    if (!guildConfig.ticketRatings) {
      guildConfig.ticketRatings = {};
    }
    
    guildConfig.ticketRatings[ticketId] = rating;
    configManager.saveGuildConfig(guildId, guildConfig);
  } catch (error) {
    console.error('Erro ao salvar avaliação:', error);
  }
}

async function createTicket(interaction, panelConfig) {
  const guildId = interaction.guild.id;
  const config = getConfig(guildId);
  if (!config || !config.general.enabled) {
    return interaction.reply({
      content: '❌ Sistema de tickets está desabilitado!',
      flags: 64
    });
  }
  
  const guild = interaction.guild;
  const member = interaction.member;
  
  // Verificar se já tem ticket aberto
  const existingTicket = guild.channels.cache.find(
    ch => ch.topic && ch.topic.includes(`Ticket de ${member.id}`)
  );
  
  if (existingTicket) {
    return interaction.reply({
      content: `❌ Você já tem um ticket aberto: ${existingTicket}`,
      flags: 64
    });
  }
  
  await interaction.deferReply({ flags: 64 });
  
  try {
    // Criar canal de ticket
    const ticketNumber = Date.now().toString().slice(-6);
    const ticketChannel = await guild.channels.create({
      name: `ticket-${member.user.username}-${ticketNumber}`,
      type: ChannelType.GuildText,
      parent: config.general.categoryId || null,
      topic: `Ticket de ${member.id} | Painel: ${panelConfig.name}`,
      permissionOverwrites: [
        {
          id: guild.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: member.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        },
        {
          id: guild.members.me.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ManageChannels
          ]
        }
      ]
    });
    
    // Adicionar staff role se configurado
    if (config.general.staffRoleId) {
      await ticketChannel.permissionOverwrites.create(config.general.staffRoleId, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true
      });
    }
    
    // Salvar ticket ativo
    saveActiveTicket(guildId, ticketChannel.id, {
      userId: member.id,
      panelId: panelConfig.id,
      createdAt: new Date().toISOString(),
      staffId: null
    });
    
    // Botão de fechar
    const closeButton = new ButtonBuilder()
      .setCustomId(`ticket_close_${ticketChannel.id}`)
      .setLabel('Fechar Ticket')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger);
    
    const row = new ActionRowBuilder().addComponents(closeButton);
    
    // Mensagem inicial
    let content = `🎫 **Ticket Criado**\n\n`;
    content += `👤 **Usuário:** ${member}\n`;
    content += `📋 **Assunto:** ${panelConfig.name}\n\n`;
    content += `Nossa equipe responderá em breve!`;
    
    if (config.general.autoMention && config.general.staffRoleId) {
      content = `<@&${config.general.staffRoleId}>\n\n` + content;
    }
    
    await ticketChannel.send({
      content,
      components: [row],
      allowedMentions: { parse: ['roles'] }
    });
    
    await interaction.followUp({
      content: `✅ Ticket criado: ${ticketChannel}`,
      flags: 64
    });
    
    console.log(`🎫 Ticket criado: ${ticketChannel.name} por ${member.user.tag}`);
  } catch (error) {
    console.error('Erro ao criar ticket:', error);
    await interaction.followUp({
      content: '❌ Erro ao criar ticket!',
      flags: 64
    });
  }
}

async function closeTicket(interaction, channelId, reason) {
  const guildId = interaction.guild.id;
  const config = getConfig(guildId);
  const channel = interaction.guild.channels.cache.get(channelId);
  
  if (!channel) {
    return interaction.reply({
      content: '❌ Canal não encontrado!',
      flags: 64
    });
  }
  
  const ticketData = getActiveTicket(guildId, channelId);
  if (!ticketData) {
    return interaction.reply({
      content: '❌ Este não é um ticket válido!',
      flags: 64
    });
  }
  
  if (config.general.requireCloseReason && !reason) {
    return interaction.reply({
      content: '❌ É necessário fornecer um motivo para fechar o ticket!',
      flags: 64
    });
  }
  
  await interaction.deferReply();
  
  try {
    // Mensagem de fechamento
    await channel.send({
      content: `🔒 **Ticket Fechado**\n\n` +
               `👤 **Fechado por:** ${interaction.user}\n` +
               `📝 **Motivo:** ${reason || 'Não especificado'}\n\n` +
               `Este canal será deletado em 5 segundos...`,
      allowedMentions: { parse: [] }
    });
    
    // Log
    if (config.general.logChannelId) {
      const logChannel = interaction.guild.channels.cache.get(config.general.logChannelId);
      if (logChannel) {
        await logChannel.send({
          content: `📋 **Ticket Fechado**\n\n` +
                   `🎫 **Canal:** ${channel.name}\n` +
                   `👤 **Usuário:** <@${ticketData.userId}>\n` +
                   `👮 **Fechado por:** ${interaction.user}\n` +
                   `📝 **Motivo:** ${reason || 'Não especificado'}\n` +
                   `🕐 **Data:** ${new Date().toLocaleString('pt-BR')}`,
          allowedMentions: { parse: [] }
        });
      }
    }
    
    // Remover do registro
    removeActiveTicket(guildId, channelId);
    
    // Deletar canal
    setTimeout(async () => {
      try {
        await channel.delete('Ticket fechado');
        console.log(`🗑️ Ticket deletado: ${channel.name}`);
      } catch (error) {
        console.error('Erro ao deletar canal de ticket:', error);
      }
    }, 5000);
    
    await interaction.editReply('✅ Ticket será fechado em 5 segundos...');
  } catch (error) {
    console.error('Erro ao fechar ticket:', error);
    await interaction.editReply('❌ Erro ao fechar ticket!');
  }
}

async function rateTicket(interaction, rating, comment) {
  const guildId = interaction.guild.id;
  const config = getConfig(guildId);
  if (!config.ratings.enabled) {
    return interaction.reply({
      content: '❌ Sistema de avaliações está desabilitado!',
      flags: 64
    });
  }
  
  const ticketData = getActiveTicket(guildId, interaction.channel.id);
  if (!ticketData) {
    return interaction.reply({
      content: '❌ Este não é um ticket válido!',
      flags: 64
    });
  }
  
  // Salvar avaliação
  saveRating(guildId, interaction.channel.id, {
    userId: interaction.user.id,
    staffId: ticketData.staffId,
    rating,
    comment: comment || '',
    timestamp: new Date().toISOString()
  });
  
  // Enviar feedback
  if (config.ratings.feedbackChannelId) {
    const feedbackChannel = interaction.guild.channels.cache.get(config.ratings.feedbackChannelId);
    if (feedbackChannel) {
      const stars = '⭐'.repeat(rating);
      await feedbackChannel.send({
        content: `📊 **Nova Avaliação de Ticket**\n\n` +
                 `${stars} (${rating}/5)\n` +
                 `👤 **Usuário:** ${interaction.user}\n` +
                 `💬 **Comentário:** ${comment || 'Sem comentário'}\n` +
                 `🕐 **Data:** ${new Date().toLocaleString('pt-BR')}`,
        allowedMentions: { parse: [] }
      });
    }
  }
  
  await interaction.reply({
    content: `✅ Obrigado pela sua avaliação! ${' ⭐'.repeat(rating)}`,
    flags: 64
  });
  
  console.log(`⭐ Avaliação de ticket: ${rating}/5 por ${interaction.user.tag}`);
}

module.exports = {
  getConfig,
  createTicket,
  closeTicket,
  rateTicket,
  getActiveTicket,
  saveActiveTicket,
  removeActiveTicket
};
