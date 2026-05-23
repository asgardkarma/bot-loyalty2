/**
 * handlers/ticketHandler.js
 * Gerencia botões de tickets (ticket_create_, ticket_close_, joinus_ticket_, ticket_subject_, close_ticket_)
 */

const ticketSystem = require('../modules/tickets/ticketSystem');
const msg = require('../messages');

async function handle(interaction) {
  const { customId } = interaction;

  // ── ticket_create_<panelId> ───────────────────────────────────────────────
  if (customId.startsWith('ticket_create_')) {
    const panelId = customId.split('_')[2];
    const config = ticketSystem.getConfig(interaction.guildId);
    if (!config?.panels) return interaction.reply(msg.ticketNotConfigured());
    const panel = config.panels.find(p => p.id === panelId);
    if (!panel) return interaction.reply(msg.ticketPanelNotFound());
    await ticketSystem.createTicket(interaction, panel);
    return true;
  }

  // ── ticket_close_<channelId> ──────────────────────────────────────────────
  if (customId.startsWith('ticket_close_')) {
    const channelId = customId.split('_')[2];
    await interaction.reply(msg.ticketAskReason());
    const collected = await interaction.channel.awaitMessages({
      filter: m => m.author.id === interaction.user.id,
      max: 1,
      time: 60_000,
      errors: ['time'],
    }).catch(() => null);
    if (!collected) return interaction.followUp(msg.ticketCloseTimeout());
    await ticketSystem.closeTicket(interaction, channelId, collected.first().content);
    return true;
  }

  // ── close_ticket_<channelId> ──────────────────────────────────────────────
  if (customId.startsWith('close_ticket_')) {
    const channelId = customId.split('_')[2];
    const channel = interaction.guild.channels.cache.get(channelId);
    if (!channel) return interaction.reply(msg.ticketChannelNotFound());
    const isAdmin = interaction.member.permissions.has('Administrator');
    const isOwner = channel.name.includes(interaction.user.username.toLowerCase());
    if (!isAdmin && !isOwner) return interaction.reply(msg.ticketNoPermission());
    await interaction.reply(msg.ticketClosing());
    setTimeout(() => channel.delete().catch(console.error), 5000);
    return true;
  }

  // ── joinus_ticket_<categoryId> ────────────────────────────────────────────
  if (customId.startsWith('joinus_ticket_')) {
    const categoryId = customId.split('_')[2];
    await interaction.deferReply({ flags: 64 });
    const category = interaction.guild.channels.cache.get(categoryId);
    if (!category) return interaction.followUp(msg.joinusCategoryNotFound());

    const existing = interaction.guild.channels.cache.find(
      ch => ch.name === `ticket-${interaction.user.username.toLowerCase()}` && ch.parentId === categoryId
    );
    if (existing) return interaction.followUp(msg.joinusAlreadyOpen(existing));

    try {
      const ticketChannel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username.toLowerCase()}`,
        type: 0,
        parent: categoryId,
        permissionOverwrites: [
          { id: interaction.guild.id, deny: ['ViewChannel'] },
          { id: interaction.user.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] },
          {
            id: interaction.guild.roles.cache.find(r => r.permissions.has('Administrator'))?.id || interaction.guild.ownerId,
            allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'ManageChannels'],
          },
        ],
      });

      const adminRole = interaction.guild.roles.cache.find(r => r.permissions.has('Administrator'));
      if (adminRole) {
        await ticketChannel.permissionOverwrites.create(adminRole, {
          ViewChannel: true, SendMessages: true, ReadMessageHistory: true, ManageChannels: true,
        });
      }

      const headerContainer = msg.joinusTicketOpen(interaction.user.id);
      const buttonsContainer = msg.joinusSubjectButtons(ticketChannel.id);

      await ticketChannel.send({
        components: [headerContainer, buttonsContainer],
        flags: msg.CV2,
        allowedMentions: { parse: ['users'] },
      });

      await interaction.followUp(msg.joinusCreated(ticketChannel));
    } catch (err) {
      console.error('Erro ao criar ticket joinus:', err);
      await interaction.followUp(msg.joinusError());
    }
    return true;
  }

  // ── ticket_subject_<channelId>_<subject> ──────────────────────────────────
  if (customId.startsWith('ticket_subject_')) {
    const parts = customId.split('_');
    const channelId = parts[2];
    const subject   = parts[3];
    const channel   = interaction.guild.channels.cache.get(channelId);
    if (!channel) return interaction.reply(msg.ticketChannelNotFound());

    try {
      const newName = subject === 'migracao'
        ? `mig-${interaction.user.username.toLowerCase()}`
        : `rec-${interaction.user.username.toLowerCase()}`;
      await channel.setName(newName);

      await interaction.update(msg.joinusSubjectChosen(interaction.user.id, subject, channelId, newName));
      await channel.send(msg.joinusSubjectConfirm(subject === 'migracao' ? '🔄 Migração' : '👥 Recrutamento', newName));
    } catch (err) {
      console.error('Erro ao definir assunto:', err);
      await interaction.reply(msg.joinusSubjectError());
    }
    return true;
  }

  return false;
}

module.exports = { handle };
