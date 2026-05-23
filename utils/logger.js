const { 
  TextDisplayBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  SectionBuilder, 
  SeparatorBuilder, 
  SeparatorSpacingSize, 
  ContainerBuilder,
  MessageFlags
} = require('discord.js');

class LoggerUtil {
  /**
   * Cria um componente de log estilizado usando Components V2
   * @param {string} title - Título do log
   * @param {string} description - Descrição do log
   * @param {Array} attachments - Array de anexos da mensagem (opcional)
   * @returns {Object}
   */
  static createLogComponent(title, description, attachments = []) {
    const container = new ContainerBuilder();
    
    // Adicionar texto principal
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`**${title}**\n${description}`)
    );

    // Adicionar separador
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
    );

    // Se houver anexos de imagem, adicionar informação sobre eles (sem exibir)
    if (Array.isArray(attachments) && attachments.length > 0) {
      const images = attachments.filter(att => att.contentType?.startsWith('image/'));
      if (images.length > 0) {
        const imageInfo = images.map(img => 
          `📎 ${img.name} (${(img.size / 1024).toFixed(2)} KB)`
        ).join('\n');
        
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`**Anexos:**\n${imageInfo}`)
        );

        container.addSeparatorComponents(
          new SeparatorBuilder()
            .setSpacing(SeparatorSpacingSize.Small)
            .setDivider(true)
        );
      }
    }

    return { 
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    };
  }

  /**
   * Formata menção de usuário sem notificação (silenciosa)
   * @param {string} userId - ID do usuário
   * @returns {string}
   */
  static formatUserMention(userId) {
    return `<@${userId}>`;
  }

  /**
   * Formata timestamp
   * @param {Date} date - Data
   * @returns {string}
   */
  static formatTimestamp(date = new Date()) {
    return `<t:${Math.floor(date.getTime() / 1000)}:F>`;
  }

  /**
   * Gera ID único para botões
   * @returns {string}
   */
  static generateButtonId() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }
}

module.exports = LoggerUtil;
