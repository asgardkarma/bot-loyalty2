const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { normalizeText } = require('../modules/antispam/utils');
const { analyzeMessage } = require('../modules/antispam/detector');
const CONFIG = require('../modules/antispam/config');

module.exports = {
  name: 'testspam',
  description: 'Testa o sistema anti-spam sem aplicar punições',
  async execute(message, args) {
    // Apenas administradores
    if (!message.member.permissions.has('Administrator')) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro:** Você precisa ser administrador para usar este comando!')
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    const texto = args.join(' ');
    if (!texto) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('❌ **Erro:** Uso: `!testspam <texto>`')
      );
      
      return message.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }

    // Criar mensagem fake para análise
    const fakeMessage = {
      content: texto,
      mentions: { everyone: false, users: new Map() },
      attachments: new Map(),
    };

    const normalized = normalizeText(texto);
    const [score, reasons] = analyzeMessage(fakeMessage, normalized);
    const isSpam = score >= CONFIG.score_threshold;

    const container = new ContainerBuilder();
    
    let resultText = `**🔍 ANÁLISE DE SPAM**\n\n`;
    resultText += `📊 **Score:** ${score}/100\n`;
    resultText += `⚠️ **É spam?** ${isSpam ? '✅ Sim' : '❌ Não'}\n`;
    resultText += `🎯 **Threshold:** ${CONFIG.score_threshold}\n\n`;
    
    if (reasons.length > 0) {
      resultText += `**Padrões encontrados:**\n${reasons.map(r => `• ${r}`).join('\n')}\n\n`;
    } else {
      resultText += `**Padrões encontrados:** Nenhum\n\n`;
    }
    
    resultText += `**⚠️ Observação:**\n`;
    resultText += `Attachments, menções, flood e raid são avaliados melhor em mensagens reais.`;

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(resultText)
    );

    await message.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  },
};
