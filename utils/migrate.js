/**
 * Script de Migração de Configurações Antigas
 * 
 * Este script ajuda a migrar configurações antigas (arquivos separados)
 * para a nova estrutura (um arquivo por servidor).
 * 
 * USO: node utils/migrate.js
 */

const fs = require('fs');
const path = require('path');
const configManager = require('./configManager');

console.log('🔄 Iniciando migração de configurações...\n');

// Função para ler arquivo JSON antigo
function readOldConfig(filename) {
  try {
    const filePath = path.join(__dirname, '../data', filename);
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error(`❌ Erro ao ler ${filename}:`, error.message);
  }
  return null;
}

// Função para migrar warns
function migrateWarns(guildId) {
  const warns = readOldConfig('warns.json');
  if (!warns) return;

  const guildConfig = configManager.getGuildConfig(guildId);
  if (!guildConfig) return;

  // Filtrar warns deste servidor
  Object.keys(warns).forEach(key => {
    if (key.startsWith(`${guildId}:`)) {
      const userId = key.split(':')[1];
      guildConfig.warns[userId] = warns[key];
    }
  });

  configManager.saveGuildConfig(guildId, guildConfig);
  console.log(`✅ Warns migrados para servidor ${guildId}`);
}

// Função para migrar invites
function migrateInvites(guildId) {
  const invites = readOldConfig('invites.json');
  if (!invites) return;

  const guildConfig = configManager.getGuildConfig(guildId);
  if (!guildConfig) return;

  // Filtrar invites deste servidor
  Object.keys(invites).forEach(key => {
    if (key.startsWith(`${guildId}:`)) {
      const inviteCode = key.split(':')[1];
      guildConfig.invites[inviteCode] = invites[key];
    }
  });

  configManager.saveGuildConfig(guildId, guildConfig);
  console.log(`✅ Invites migrados para servidor ${guildId}`);
}

// Função para migrar tickets ativos
function migrateActiveTickets(guildId) {
  const activeTickets = readOldConfig('tickets_active.json');
  if (!activeTickets) return;

  const guildConfig = configManager.getGuildConfig(guildId);
  if (!guildConfig) return;

  // Tickets ativos já estão por channelId, só precisamos copiar
  guildConfig.activeTickets = activeTickets;

  configManager.saveGuildConfig(guildId, guildConfig);
  console.log(`✅ Tickets ativos migrados para servidor ${guildId}`);
}

// Função para migrar avaliações de tickets
function migrateTicketRatings(guildId) {
  const ratings = readOldConfig('tickets_ratings.json');
  if (!ratings) return;

  const guildConfig = configManager.getGuildConfig(guildId);
  if (!guildConfig) return;

  guildConfig.ticketRatings = ratings;

  configManager.saveGuildConfig(guildId, guildConfig);
  console.log(`✅ Avaliações de tickets migradas para servidor ${guildId}`);
}

// Função principal de migração
function migrate(guildId) {
  console.log(`\n📦 Migrando servidor ${guildId}...`);

  // Criar config se não existir
  const config = configManager.getGuildConfig(guildId);
  if (!config) {
    console.error(`❌ Não foi possível criar config para servidor ${guildId}`);
    return;
  }

  // Migrar dados
  migrateWarns(guildId);
  migrateInvites(guildId);
  migrateActiveTickets(guildId);
  migrateTicketRatings(guildId);

  console.log(`✅ Migração concluída para servidor ${guildId}\n`);
}

// Executar migração
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('❌ Uso: node utils/migrate.js <guildId>');
  console.log('Exemplo: node utils/migrate.js 1503527765083684935');
  process.exit(1);
}

const guildId = args[0];
migrate(guildId);

console.log('\n✅ Migração finalizada!');
console.log('📝 Verifique o arquivo em: data/guilds/' + guildId + '.json');
