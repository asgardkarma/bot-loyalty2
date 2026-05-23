const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const configManager = require('../utils/configManager');

// Gerar código de verificação aleatório
function generateCaptchaCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

// Armazenar verificações pendentes
const pendingVerifications = new Map();

module.exports = (client) => {
    console.log('🔐 Módulo de Captcha carregado');
    
    // Quando um membro entra no servidor
    client.on('guildMemberAdd', async (member) => {
        const guildConfig = configManager.getGuildConfig(member.guild.id);
        if (!guildConfig) return;
        
        const config = guildConfig.captcha;
        if (!config || !config.enabled) return;
        if (!config.channelId || !config.roleId) {
            console.log('⚠️ Captcha habilitado mas sem canal/role configurado');
            return;
        }
        
        const channel = member.guild.channels.cache.get(config.channelId);
        if (!channel) {
            console.log('❌ Canal de captcha não encontrado');
            return;
        }
        
        const role = member.guild.roles.cache.get(config.roleId);
        if (!role) {
            console.log('❌ Role de captcha não encontrado');
            return;
        }
        
        // Gerar código de verificação
        const code = generateCaptchaCode();
        
        // Criar embed
        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('🔐 Verificação de Segurança')
            .setDescription(`Bem-vindo(a) ao servidor, ${member}!\n\nPara acessar o servidor, você precisa completar a verificação de segurança.`)
            .addFields(
                { name: '📝 Seu código de verificação:', value: `\`\`\`${code}\`\`\``, inline: false },
                { name: '⏱️ Tempo limite:', value: `${config.timeout} segundos`, inline: false },
                { name: '❓ Como verificar:', value: 'Clique no botão abaixo e digite o código exatamente como mostrado acima.', inline: false }
            )
            .setFooter({ text: 'Sistema de Segurança Seallz' })
            .setTimestamp();
        
        // Criar botão
        const button = new ButtonBuilder()
            .setCustomId(`captcha_verify_${member.id}`)
            .setLabel('Verificar')
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success);
        
        const row = new ActionRowBuilder().addComponents(button);
        
        try {
            // Enviar mensagem no canal
            const message = await channel.send({
                content: `${member}`,
                embeds: [embed],
                components: [row]
            });
            
            // Armazenar verificação pendente
            pendingVerifications.set(member.id, {
                code,
                messageId: message.id,
                channelId: channel.id,
                roleId: role.id,
                timestamp: Date.now(),
                timeout: config.timeout * 1000
            });
            
            console.log(`✅ Captcha enviado para ${member.user.tag}`);
            
            // Timeout automático
            setTimeout(async () => {
                if (pendingVerifications.has(member.id)) {
                    pendingVerifications.delete(member.id);
                    
                    try {
                        await message.delete();
                        await member.kick('Não completou a verificação de segurança no tempo limite');
                        console.log(`⏱️ ${member.user.tag} foi expulso por timeout de captcha`);
                    } catch (error) {
                        console.error('❌ Erro ao expulsar membro por timeout:', error);
                    }
                }
            }, config.timeout * 1000);
            
        } catch (error) {
            console.error('❌ Erro ao enviar captcha:', error);
        }
    });
    
    // Interação com botão de verificação
    client.on('interactionCreate', async (interaction) => {
        if (!interaction.isButton()) return;
        if (!interaction.customId.startsWith('captcha_verify_')) return;
        
        const memberId = interaction.customId.split('_')[2];
        
        if (interaction.user.id !== memberId) {
            return interaction.reply({
                content: '❌ Esta verificação não é para você!',
                ephemeral: true
            });
        }
        
        const verification = pendingVerifications.get(memberId);
        if (!verification) {
            return interaction.reply({
                content: '❌ Verificação expirada ou já completada!',
                ephemeral: true
            });
        }
        
        // Criar modal para input do código
        const { ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
        
        const modal = new ModalBuilder()
            .setCustomId(`captcha_modal_${memberId}`)
            .setTitle('Verificação de Segurança');
        
        const codeInput = new TextInputBuilder()
            .setCustomId('captcha_code')
            .setLabel('Digite o código de verificação:')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Ex: ABC123')
            .setRequired(true)
            .setMaxLength(6)
            .setMinLength(6);
        
        const row = new ActionRowBuilder().addComponents(codeInput);
        modal.addComponents(row);
        
        await interaction.showModal(modal);
    });
    
    // Resposta do modal
    client.on('interactionCreate', async (interaction) => {
        if (!interaction.isModalSubmit()) return;
        if (!interaction.customId.startsWith('captcha_modal_')) return;
        
        const memberId = interaction.customId.split('_')[2];
        const verification = pendingVerifications.get(memberId);
        
        if (!verification) {
            return interaction.reply({
                content: '❌ Verificação expirada!',
                ephemeral: true
            });
        }
        
        const inputCode = interaction.fields.getTextInputValue('captcha_code').toUpperCase();
        
        if (inputCode === verification.code) {
            // Código correto!
            try {
                const member = interaction.member;
                const role = interaction.guild.roles.cache.get(verification.roleId);
                
                if (role) {
                    await member.roles.add(role);
                }
                
                // Deletar mensagem de captcha
                const channel = interaction.guild.channels.cache.get(verification.channelId);
                if (channel) {
                    const message = await channel.messages.fetch(verification.messageId).catch(() => null);
                    if (message) await message.delete();
                }
                
                pendingVerifications.delete(memberId);
                
                await interaction.reply({
                    content: '✅ Verificação completada com sucesso! Bem-vindo(a) ao servidor!',
                    ephemeral: true
                });
                
                console.log(`✅ ${member.user.tag} completou a verificação de captcha`);
                
            } catch (error) {
                console.error('❌ Erro ao completar verificação:', error);
                await interaction.reply({
                    content: '❌ Erro ao completar verificação. Contate um administrador.',
                    ephemeral: true
                });
            }
        } else {
            // Código incorreto
            await interaction.reply({
                content: '❌ Código incorreto! Tente novamente.',
                ephemeral: true
            });
        }
    });
};
