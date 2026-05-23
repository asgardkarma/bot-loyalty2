const { 
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  PermissionFlagsBits
} = require('discord.js');
const serverSetup = require('../utils/setupServer');

module.exports = {
  name: 'setup',
  description: 'Reconfigura o servidor automaticamente (cria canais de log e configurações)',
  async execute(message, args) {
    try {
      // Verificar permissão de administrador
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        const container = new ContainerBuilder();
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent('❌ **Erro**\nVocê precisa ser administrador para usar este comando!')
        );

        return message.channel.send({
          components: [container],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        });
      }

      // Mensagem de início
      const startContainer = new ContainerBuilder();
      startContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '🔧 **Configuração Automática**\n\n' +
          'Iniciando configuração do servidor...\n' +
          'Isso pode levar alguns segundos.'
        )
      );

      const startMsg = await message.channel.send({
        components: [startContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

      // Executar setup
      const success = await serverSetup.setupServer(message.guild);

      // Mensagem de resultado
      const resultContainer = new ContainerBuilder();
      
      if (success) {
        resultContainer.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            '✅ **Configuração Concluída!**\n\n' +
            '**O que foi configurado:**\n' +
            '• 📋 Categoria de logs criada\n' +
            '• 📝 18 canais de log configurados\n' +
            '• 📦 Arquivos de dados inicializados\n' +
            '• ⚙️ Config.json atualizado\n\n' +
            '**Próximos passos:**\n' +
            '1. Acesse o dashboard para configurar funcionalidades\n' +
            '2. Use `!menu` para ver todos os comandos\n' +
            '3. Configure as funcionalidades conforme necessário\n\n' +
            '**Dashboard:** `http://localhost:' + (process.env.DASHBOARD_PORT || 3000) + '`'
          )
        );
      } else {
        resultContainer.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            '❌ **Erro na Configuração**\n\n' +
            'Ocorreu um erro durante a configuração automática.\n' +
            'Verifique as permissões do bot e tente novamente.\n\n' +
            '**Permissões necessárias:**\n' +
            '• Gerenciar Canais\n' +
            '• Enviar Mensagens\n' +
            '• Ver Canais'
          )
        );
      }

      await startMsg.edit({
        components: [resultContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

    } catch (error) {
      console.error('Erro ao executar comando setup:', error);
      
      const errorContainer = new ContainerBuilder();
      errorContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          '❌ **Erro**\n\n' +
          'Ocorreu um erro ao executar a configuração.\n' +
          'Verifique as permissões do bot e tente novamente.'
        )
      );

      await message.channel.send({
        components: [errorContainer],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
    }
  },
};
