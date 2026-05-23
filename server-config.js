// ═══════════════════════════════════════════════════════════════════════════
// SEALLZ SYSTEM - CONFIGURAÇÃO DO SERVIDOR
// ═══════════════════════════════════════════════════════════════════════════

// Proteção: impede execução no contexto Node.js
if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
  if (typeof module !== 'undefined') {
    console.warn('⚠️ server-config.js não deve ser carregado no Node.js - apenas no browser');
    module.exports = {};
  }
  throw new Error('server-config.js requer ambiente browser (window/localStorage)');
}

console.log('🚀 server-config.js carregado! Versão 4.0 - Debug Completo');

const sessionId = localStorage.getItem('sessionId');
const guildId = window.location.pathname.split('/')[2];

let serverData = null;
let channelsData = [];
let rolesData = [];
let selectedRoles = [];
let logChannelsConfig = {};
let serverStats = null;
let botProfile = null;

// Tipos de logs com ícones e descrições
const LOG_TYPES = {
    'channelsUpdate': { icon: 'hashtag', name: 'Canais', desc: 'Criar, deletar e editar canais' },
    'rolesUpdate': { icon: 'shield-alt', name: 'Cargos', desc: 'Criar, deletar e editar cargos' },
    'membersUpdate': { icon: 'users', name: 'Membros', desc: 'Entrar, sair e atualizar membros' },
    'messageLogs': { icon: 'comment', name: 'Mensagens', desc: 'Deletar e editar mensagens' },
    'banLogs': { icon: 'ban', name: 'Banimentos', desc: 'Banir e desbanir membros' },
    'voiceLogs': { icon: 'microphone', name: 'Voz', desc: 'Atividade em canais de voz' },
    'muteLogs': { icon: 'volume-mute', name: 'Mutes', desc: 'Timeouts aplicados e removidos' },
    'spam': { icon: 'exclamation-triangle', name: 'Spam', desc: 'Detecção de spam e flood' },
    'serverUpdate': { icon: 'server', name: 'Servidor', desc: 'Alterações no servidor' },
    'moderation': { icon: 'gavel', name: 'Moderação', desc: 'Kicks e ações de moderação' },
    'emoji': { icon: 'smile', name: 'Emojis', desc: 'Criar, deletar e editar emojis' },
    'sticker': { icon: 'sticky-note', name: 'Stickers', desc: 'Criar, deletar e editar stickers' },
    'pin': { icon: 'thumbtack', name: 'Pins', desc: 'Fixar e desafixar mensagens' },
    'invite': { icon: 'link', name: 'Convites', desc: 'Criar e deletar convites' },
    'reaction': { icon: 'heart', name: 'Reações', desc: 'Adicionar e remover reações' },
    'integration': { icon: 'plug', name: 'Integrações', desc: 'Bots e webhooks' },
    'event': { icon: 'calendar', name: 'Eventos', desc: 'Eventos agendados' },
    'thread': { icon: 'comments', name: 'Threads', desc: 'Criar, arquivar e deletar threads' }
};

if (!sessionId) {
    window.location.href = '/';
}

// ═══════════════════════════════════════════════════════════════════════════
// FUNÇÕES DE API
// ═══════════════════════════════════════════════════════════════════════════

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
            'X-Session-Id': sessionId
        }
    });

    if (response.status === 401) {
        localStorage.removeItem('sessionId');
        window.location.href = '/';
        return null;
    }

    return response.json();
}

// Buscar canais do servidor (requisição separada)
async function fetchChannels() {
    console.log('📡 Buscando canais do servidor...');
    const data = await apiRequest(`/api/servers/${guildId}`);
    if (!data || !data.channels) {
        console.error('❌ Erro ao buscar canais');
        return [];
    }
    const channels = data.channels.filter(ch => ch.type === 0).sort((a, b) => a.name.localeCompare(b.name));
    console.log(`✅ ${channels.length} canais carregados`);
    return channels;
}

// Buscar cargos do servidor (requisição separada)
async function fetchRoles() {
    console.log('📡 Buscando cargos do servidor...');
    const data = await apiRequest(`/api/servers/${guildId}`);
    if (!data || !data.roles) {
        console.error('❌ Erro ao buscar cargos');
        return [];
    }
    const roles = data.roles.filter(r => r.name !== '@everyone').sort((a, b) => b.position - a.position);
    console.log(`✅ ${roles.length} cargos carregados`);
    return roles;
}

// Função auxiliar para criar select de canal com estilo
function createChannelSelect(channels, selectedId = '', placeholder = 'Selecione um canal') {
    const options = channels.map(ch => `
        <option value="${ch.id}" ${selectedId === ch.id ? 'selected' : ''}>
            # ${ch.name}
        </option>
    `).join('');
    
    return `<option value="">${placeholder}</option>${options}`;
}

// Função auxiliar para criar select de cargo com estilo
function createRoleSelect(roles, selectedId = '', placeholder = 'Selecione um cargo') {
    const options = roles.map(role => {
        const roleColor = role.color ? `#${role.color.toString(16).padStart(6, '0')}` : '#99aab5';
        return `
            <option value="${role.id}" ${selectedId === role.id ? 'selected' : ''} data-color="${roleColor}">
                ${role.name}
            </option>
        `;
    }).join('');
    
    return `<option value="">${placeholder}</option>${options}`;
}

// Aplicar classes CSS aos selects após criação
function styleSelects() {
    // Adicionar classe aos selects de canal
    document.querySelectorAll('select[id*="channel"]').forEach(select => {
        if (!select.classList.contains('channel-select')) {
            select.classList.add('channel-select');
        }
    });
    
    // Adicionar classe aos selects de cargo
    document.querySelectorAll('select[id*="role"]').forEach(select => {
        if (!select.classList.contains('role-select')) {
            select.classList.add('role-select');
        }
    });
    
    // Inicializar custom inputs
    if (window.initCustomInputs) {
        setTimeout(() => {
            window.initCustomInputs();
        }, 100);
    }
}

// Buscar categorias do servidor (requisição separada)
async function fetchCategories() {
    console.log('📡 Buscando categorias do servidor...');
    const data = await apiRequest(`/api/servers/${guildId}`);
    if (!data || !data.channels) {
        console.error('❌ Erro ao buscar categorias');
        return [];
    }
    const categories = data.channels.filter(ch => ch.type === 4).sort((a, b) => a.name.localeCompare(b.name));
    console.log(`✅ ${categories.length} categorias carregadas`);
    return categories;
}

// ═══════════════════════════════════════════════════════════════════════════
// NAVEGAÇÃO
// ═══════════════════════════════════════════════════════════════════════════

function setupNavigation() {
    console.log('🎯 setupNavigation() - INICIANDO');
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    console.log(`📋 Encontrados ${navItems.length} itens de navegação`);
    
    navItems.forEach((item, index) => {
        console.log(`  ${index + 1}. ${item.dataset.section}`);
        item.addEventListener('click', async (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            
            console.log(`🔄 Navegando para seção: ${section}`);
            
            // Atualizar nav ativo
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            // Mostrar seção
            document.querySelectorAll('.content-section').forEach(sec => {
                sec.style.display = 'none';
            });
            document.getElementById(`section-${section}`).style.display = 'block';
            
            // Carregar dados da seção
            console.log(`📥 Carregando dados da seção: ${section}`);
            await loadSectionData(section);
            console.log(`✅ Seção ${section} carregada`);
        });
    });
    
    console.log('✅ setupNavigation() - Event listeners registrados!');
    
    // Listener para color picker
    const colorInput = document.getElementById('bot-color');
    if (colorInput) {
        colorInput.addEventListener('input', (e) => {
            const preview = document.getElementById('color-preview');
            if (preview) {
                preview.textContent = e.target.value.toUpperCase();
            }
        });
    }
}

// Carregar dados específicos de cada seção
async function loadSectionData(section) {
    console.log(`📊 loadSectionData(${section}) - Verificando dados...`);
    console.log(`  - serverData:`, serverData ? 'OK' : 'VAZIO');
    console.log(`  - channelsData:`, channelsData ? `${channelsData.length} canais` : 'VAZIO');
    console.log(`  - rolesData:`, rolesData ? `${rolesData.length} cargos` : 'VAZIO');
    
    // GARANTIR que os dados do servidor estejam carregados
    if (!serverData || !channelsData || channelsData.length === 0 || !rolesData || rolesData.length === 0) {
        console.log('⚠️ Dados vazios! Recarregando dados do servidor...');
        await loadServer();
        console.log(`  - Após reload - channelsData: ${channelsData.length}, rolesData: ${rolesData.length}`);
    }
    
    const loadFunctions = {
        'overview': loadOverview,
        'bot-profile': loadBotProfile,
        'logs': loadLogs,
        'anti-raid': loadAntiRaid,
        'anti-bot': loadAntiBot,
        'anti-fake': loadAntiFake,
        'anti-link': loadAntiLink,
        'anti-spam': loadAntiSpam,
        'warns': loadWarns,
        'blacklist': loadBlacklist,
        'backup': loadBackup,
        'autorole': loadAutorole,
        'welcome': loadWelcome,
        'auto-message': loadAutoMessage,
        'auto-reaction': loadAutoReaction,
        'captcha': loadCaptcha,
        'temp-channels': loadTempChannels,
        'counters': loadCounters,
        'invite-tracker': loadInviteTracker,
        'ticket-config': loadTicketConfig,
        'ticket-manage': loadActiveTickets,
        'ticket-rating': loadTicketRatings,
        'suggestions': loadSuggestions,
        'giveaways': loadGiveaways,
        'forms': loadForms,
        'verification': loadVerification,
        'social': loadSocial,
        'games': loadGames,
        'vip': loadVIP,
        'economy': loadEconomy,
        'embed-maker': loadEmbedMaker,
        'tools': loadTools,
        'permissions': loadPermissions
    };
    
    const loadFunction = loadFunctions[section];
    if (loadFunction && typeof loadFunction === 'function') {
        try {
            console.log(`🔧 Executando função: ${loadFunction.name}`);
            await loadFunction();
            console.log(`✅ Função ${loadFunction.name} executada com sucesso`);
        } catch (error) {
            console.error(`❌ Erro ao carregar seção ${section}:`, error);
        }
    } else {
        console.warn(`⚠️ Nenhuma função de load encontrada para seção: ${section}`);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS: setar valores em inputs e sincronizar Custom Inputs automaticamente
// ═══════════════════════════════════════════════════════════════════════════

function setChecked(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.checked = !!value;
    if (window.syncCustomCheckbox) window.syncCustomCheckbox(el);
}

function setSelectValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value;
    if (window.syncCustomSelect) window.syncCustomSelect(el);
}

function setInputValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value;
}

// ═══════════════════════════════════════════════════════════════════════════
// CARREGAR DADOS DO SERVIDOR
// ═══════════════════════════════════════════════════════════════════════════

async function loadServer() {
    serverData = await apiRequest(`/api/servers/${guildId}`);
    if (!serverData) return;

    // Atualizar sidebar
    document.getElementById('sidebar-name').textContent = serverData.name;
    const sidebarIcon = document.getElementById('sidebar-icon');
    
    if (serverData.icon) {
        // Servidor tem ícone personalizado
        sidebarIcon.classList.add('has-image');
        sidebarIcon.innerHTML = `<img src="${serverData.icon}" alt="${serverData.name}" style="display: block;">`;
    } else {
        // Servidor sem ícone, mostrar primeira letra
        sidebarIcon.classList.remove('has-image');
        sidebarIcon.textContent = serverData.name.charAt(0).toUpperCase();
    }

    // Separar canais e cargos
    channelsData = serverData.channels.filter(ch => ch.type === 0).sort((a, b) => a.name.localeCompare(b.name));
    rolesData = serverData.roles.filter(r => r.name !== '@everyone').sort((a, b) => b.position - a.position);
    
    console.log(`✅ Dados carregados: ${channelsData.length} canais, ${rolesData.length} cargos`);
}

// ═══════════════════════════════════════════════════════════════════════════
// VISÃO GERAL
// ═══════════════════════════════════════════════════════════════════════════

async function loadOverview() {
    const stats = await apiRequest(`/api/servers/${guildId}/stats`);
    if (!stats) return;

    serverStats = stats;

    const container = document.getElementById('section-overview');
    const card = container.querySelector('.config-card');
    
    card.innerHTML = `
        <div class="card-header">
            <div class="card-title">
                <i class="fas fa-chart-line"></i>
                Estatísticas do Servidor
            </div>
        </div>
        <div class="card-description">
            Informações gerais sobre o servidor e o bot.
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-top: 1.5rem;">
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-users"></i></div>
                <div class="stat-value">${stats.memberCount.toLocaleString()}</div>
                <div class="stat-label">Membros Totais</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-user"></i></div>
                <div class="stat-value">${stats.humans.toLocaleString()}</div>
                <div class="stat-label">Humanos</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-robot"></i></div>
                <div class="stat-value">${stats.bots.toLocaleString()}</div>
                <div class="stat-label">Bots</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-circle" style="color: #43b581;"></i></div>
                <div class="stat-value">${stats.onlineMembers.toLocaleString()}</div>
                <div class="stat-label">Online</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-hashtag"></i></div>
                <div class="stat-value">${stats.textChannels}</div>
                <div class="stat-label">Canais de Texto</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-microphone"></i></div>
                <div class="stat-value">${stats.voiceChannels}</div>
                <div class="stat-label">Canais de Voz</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-folder"></i></div>
                <div class="stat-value">${stats.categories}</div>
                <div class="stat-label">Categorias</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-shield-alt"></i></div>
                <div class="stat-value">${stats.roles}</div>
                <div class="stat-label">Cargos</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-smile"></i></div>
                <div class="stat-value">${stats.emojis}</div>
                <div class="stat-label">Emojis</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-rocket"></i></div>
                <div class="stat-value">Nível ${stats.boostLevel}</div>
                <div class="stat-label">${stats.boostCount} Boosts</div>
            </div>
        </div>
    `;
}

// ═══════════════════════════════════════════════════════════════════════════
// PERFIL DO BOT
// ═══════════════════════════════════════════════════════════════════════════

async function loadBotProfile() {
    const profile = await apiRequest(`/api/servers/${guildId}/bot-profile`);
    if (!profile) return;

    botProfile = profile;

    setInputValue('bot-name', profile.customName || '');
    setInputValue('bot-prefix', profile.customPrefix || '!');
    setInputValue('bot-color', profile.embedColor || '#ffffff');
}

async function saveBotProfile() {
    const customName = document.getElementById('bot-name').value;
    const customPrefix = document.getElementById('bot-prefix').value;
    const embedColor = document.getElementById('bot-color').value;

    const result = await apiRequest(`/api/servers/${guildId}/bot-profile`, {
        method: 'POST',
        body: JSON.stringify({ customName, customPrefix, embedColor })
    });

    if (result && result.success) {
        showAlert('success', 'Perfil do bot atualizado! Reinicie o bot para aplicar o novo prefixo.');
        botProfile = result.profile;
    } else {
        showAlert('error', 'Erro ao salvar perfil do bot.');
    }
}

async function loadLogs() {
    const config = await apiRequest(`/api/servers/${guildId}/logchannels`);
    if (!config) return;

    logChannelsConfig = config.logChannels || {};

    // Buscar canais do servidor (requisição separada)
    console.log('📡 Buscando canais para Logs...');
    const channels = await fetchChannels();

    const container = document.getElementById('logs-config');
    container.innerHTML = '';

    Object.keys(LOG_TYPES).forEach(logType => {
        const logInfo = LOG_TYPES[logType];
        
        const formGroup = document.createElement('div');
        formGroup.className = 'form-group';
        
        formGroup.innerHTML = `
            <label class="form-label">
                <i class="fas fa-${logInfo.icon}"></i>
                ${logInfo.name}
                <span style="color: var(--text-muted); font-weight: 400; font-size: 0.85rem;">
                    - ${logInfo.desc}
                </span>
            </label>
            <select class="form-select channel-select" id="log-${logType}">
                ${createChannelSelect(channels, logChannelsConfig[logType], '-- Desabilitado --')}
            </select>
        `;
        
        container.appendChild(formGroup);
    });
    console.log(`✅ Logs: ${channels.length} canais carregados`);
    styleSelects();
}

async function saveLogs() {
    const newConfig = {};

    Object.keys(LOG_TYPES).forEach(logType => {
        const select = document.getElementById(`log-${logType}`);
        if (select && select.value) {
            newConfig[logType] = select.value;
        }
    });

    const result = await apiRequest(`/api/servers/${guildId}/logchannels`, {
        method: 'POST',
        body: JSON.stringify({ logChannels: newConfig })
    });

    if (result && result.success) {
        showAlert('success', 'Canais de log salvos! Reinicie o bot para aplicar as mudanças.');
        logChannelsConfig = newConfig;
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTO-ROLE
// ═══════════════════════════════════════════════════════════════════════════

async function loadAutorole() {
    const config = await apiRequest(`/api/servers/${guildId}/autorole`);
    if (!config) return;

    selectedRoles = config.roles || [];

    // Buscar cargos do servidor (requisição separada)
    console.log('📡 Buscando cargos para Auto-Role...');
    const roles = await fetchRoles();

    const container = document.getElementById('autorole-list');
    container.innerHTML = '';

    roles.forEach(role => {
        const isSelected = selectedRoles.includes(role.id);
        
        const roleItem = document.createElement('div');
        roleItem.className = `role-item ${isSelected ? 'selected' : ''}`;
        roleItem.onclick = () => toggleRole(role.id, roleItem);
        
        const roleColor = role.color ? `#${role.color.toString(16).padStart(6, '0')}` : '#99aab5';
        
        roleItem.innerHTML = `
            <div class="role-info">
                <div class="role-color" style="background-color: ${roleColor};"></div>
                <span class="role-name">${role.name}</span>
            </div>
            ${isSelected ? '<i class="fas fa-check" style="color: var(--success);"></i>' : ''}
        `;
        
        container.appendChild(roleItem);
    });
    console.log(`✅ Auto-Role: ${roles.length} cargos carregados`);
}

function toggleRole(roleId, element) {
    const index = selectedRoles.indexOf(roleId);
    if (index > -1) {
        selectedRoles.splice(index, 1);
        element.classList.remove('selected');
        element.querySelector('i')?.remove();
    } else {
        selectedRoles.push(roleId);
        element.classList.add('selected');
        element.innerHTML += '<i class="fas fa-check" style="color: var(--success);"></i>';
    }
}

async function saveAutorole() {
    const result = await apiRequest(`/api/servers/${guildId}/autorole`, {
        method: 'POST',
        body: JSON.stringify({ roles: selectedRoles })
    });

    if (result && result.success) {
        showAlert('success', 'Auto-role salvo com sucesso!');
    } else {
        showAlert('error', 'Erro ao salvar auto-role.');
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// ALERTAS
// ═══════════════════════════════════════════════════════════════════════════

function showAlert(type, message) {
    const container = document.getElementById('alert-container');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} show`;
    alert.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
        <span>${message}</span>
    `;
    
    container.innerHTML = '';
    container.appendChild(alert);
    
    setTimeout(() => {
        alert.classList.remove('show');
        setTimeout(() => alert.remove(), 300);
    }, 5000);
}

// ═══════════════════════════════════════════════════════════════════════════
// INICIALIZAÇÃO
// ═══════════════════════════════════════════════════════════════════════════

async function init() {
    console.log('🚀 init() - INICIANDO');
    setupNavigation();
    console.log('✅ Navegação configurada');
    
    await loadServer();
    console.log('✅ Servidor carregado');
    
    await loadOverview();
    await loadBotProfile();
    await loadLogs();
    await loadAutorole();
    // REMOVIDO: await loadServerConfig() - não é mais necessário
    
    document.getElementById('loading').style.display = 'none';
    document.getElementById('main-content').style.display = 'block';
    console.log('✅ init() - CONCLUÍDO');
}

console.log('📌 Chamando init()...');
init();


// ═══════════════════════════════════════════════════════════════════════════
// CATEGORIA 2: SEGURANÇA
// ═══════════════════════════════════════════════════════════════════════════

let securityConfig = null;

async function loadSecurity() {
    const config = await apiRequest(`/api/servers/${guildId}/security`);
    if (!config) return;
    
    securityConfig = config;
}

// Anti-Raid
async function loadAntiRaid() {
    if (!securityConfig) await loadSecurity();
    
    const config = securityConfig.antiRaid;
    setChecked('antiraid-enabled', config.enabled || false);
    setSelectValue('antiraid-limit', config.joinLimit || 10);
    setSelectValue('antiraid-window', config.timeWindow || 60);
}

async function saveAntiRaid() {
    const config = {
        enabled: document.getElementById('antiraid-enabled').checked,
        joinLimit: parseInt(document.getElementById('antiraid-limit').value),
        timeWindow: parseInt(document.getElementById('antiraid-window').value)
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/security`, {
        method: 'POST',
        body: JSON.stringify({ section: 'antiRaid', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Anti-Raid configurado com sucesso!');
        securityConfig.antiRaid = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações de Anti-Raid.');
    }
}

// Anti-Bot
async function loadAntiBot() {
    if (!securityConfig) await loadSecurity();
    
    const config = securityConfig.antiBot;
    setChecked('antibot-enabled', config.enabled || false);
    setSelectValue('antibot-action', config.action || 'kick');
}

async function saveAntiBot() {
    const config = {
        enabled: document.getElementById('antibot-enabled').checked,
        action: document.getElementById('antibot-action').value,
        whitelist: securityConfig.antiBot.whitelist || []
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/security`, {
        method: 'POST',
        body: JSON.stringify({ section: 'antiBot', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Anti-Bot configurado com sucesso!');
        securityConfig.antiBot = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações de Anti-Bot.');
    }
}

// Anti-Fake
async function loadAntiFake() {
    if (!securityConfig) await loadSecurity();
    
    const config = securityConfig.antiFake;
    setChecked('antifake-enabled', config.enabled || false);
    setSelectValue('antifake-age', config.minAccountAge || 7);
    setSelectValue('antifake-action', config.action || 'kick');
}

async function saveAntiFake() {
    const config = {
        enabled: document.getElementById('antifake-enabled').checked,
        minAccountAge: parseInt(document.getElementById('antifake-age').value),
        action: document.getElementById('antifake-action').value
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/security`, {
        method: 'POST',
        body: JSON.stringify({ section: 'antiFake', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Anti-Fake configurado com sucesso!');
        securityConfig.antiFake = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações de Anti-Fake.');
    }
}

// Anti-Link
async function loadAntiLink() {
    if (!securityConfig) await loadSecurity();
    
    const config = securityConfig.antiLink;
    
    // Setar checkbox via syncCustomCheckbox para sincronizar o CustomCheckbox
    setChecked('antilink-enabled', config.enabled || false);
    
    // Setar select via syncCustomSelect após setar o valor
    setSelectValue('antilink-action', config.action || 'delete');
    
    // Buscar canais do servidor (requisição separada)
    console.log('📡 Buscando canais para Anti-Link...');
    const channels = await fetchChannels();
    
    // Preencher canais ignorados
    const select = document.getElementById('antilink-channels');
    select.innerHTML = channels.map(ch => `
        <option value="${ch.id}" ${config.ignoredChannels?.includes(ch.id) ? 'selected' : ''}>
            # ${ch.name}
        </option>
    `).join('');
    // Re-inicializar o custom select do canal após popular as opções
    reinitCustomSelect(select);
    console.log(`✅ Anti-Link: ${channels.length} canais carregados`);
}

async function saveAntiLink() {
    const select = document.getElementById('antilink-channels');
    const selectedChannels = Array.from(select.selectedOptions).map(opt => opt.value);
    
    const config = {
        enabled: document.getElementById('antilink-enabled').checked,
        action: document.getElementById('antilink-action').value,
        ignoredChannels: selectedChannels,
        ignoredRoles: securityConfig.antiLink.ignoredRoles || [],
        allowedDomains: securityConfig.antiLink.allowedDomains || []
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/security`, {
        method: 'POST',
        body: JSON.stringify({ section: 'antiLink', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Anti-Link configurado com sucesso!');
        securityConfig.antiLink = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações de Anti-Link.');
    }
}

// Warns
async function loadWarns() {
    if (!securityConfig) await loadSecurity();
    
    const config = securityConfig.warns;
    setSelectValue('warns-action3', config.action3Warns || 'none');
    setSelectValue('warns-action5', config.action5Warns || 'none');
}

async function saveWarns() {
    const config = {
        action3Warns: document.getElementById('warns-action3').value,
        action5Warns: document.getElementById('warns-action5').value,
        logChannel: securityConfig.warns.logChannel || ''
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/security`, {
        method: 'POST',
        body: JSON.stringify({ section: 'warns', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Sistema de Avisos configurado com sucesso!');
        securityConfig.warns = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações de Avisos.');
    }
}

// Blacklist
async function loadBlacklist() {
    if (!securityConfig) await loadSecurity();
    
    const container = document.getElementById('blacklist-list');
    const users = securityConfig.blacklist?.users || [];
    
    if (users.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted);">Nenhum usuário na blacklist.</p>';
        return;
    }
    
    container.innerHTML = users.map(user => `
        <div class="blacklist-item">
            <div>
                <strong>${user.id}</strong>
                <br>
                <small style="color: var(--text-muted);">${user.reason}</small>
            </div>
            <button class="btn btn-danger" onclick="removeFromBlacklist('${user.id}')">
                <i class="fas fa-trash"></i>
                Remover
            </button>
        </div>
    `).join('');
}

async function addToBlacklist() {
    const userId = document.getElementById('blacklist-userid').value.trim();
    const reason = document.getElementById('blacklist-reason').value.trim();
    
    if (!userId) {
        showAlert('error', 'Digite o ID do usuário!');
        return;
    }
    
    const result = await apiRequest(`/api/servers/${guildId}/blacklist`, {
        method: 'POST',
        body: JSON.stringify({ userId, reason: reason || 'Sem motivo especificado' })
    });
    
    if (result && result.success) {
        showAlert('success', 'Usuário adicionado à blacklist!');
        securityConfig.blacklist = result.blacklist;
        setInputValue('blacklist-userid', '');
        setInputValue('blacklist-reason', '');
        await loadBlacklist();
    } else {
        showAlert('error', result.error || 'Erro ao adicionar à blacklist.');
    }
}

async function removeFromBlacklist(userId) {
    if (!confirm('Tem certeza que deseja remover este usuário da blacklist?')) return;
    
    const result = await apiRequest(`/api/servers/${guildId}/blacklist/${userId}`, {
        method: 'DELETE'
    });
    
    if (result && result.success) {
        showAlert('success', 'Usuário removido da blacklist!');
        securityConfig.blacklist = result.blacklist;
        await loadBlacklist();
    } else {
        showAlert('error', 'Erro ao remover da blacklist.');
    }
}


// ═══════════════════════════════════════════════════════════════════════════
// CATEGORIA 3: SERVIDOR
// ═══════════════════════════════════════════════════════════════════════════

let serverConfig = null;

async function loadServerConfig() {
    // REMOVIDO: Não há mais endpoint genérico server-config
    // Cada módulo agora tem seu próprio endpoint
    console.log('⚠️ loadServerConfig() está deprecated - use endpoints específicos');
}

// Bem-Vindo
async function loadWelcome() {
    const config = await apiRequest(`/api/servers/${guildId}/welcome`);
    if (!config) return;
    
    setChecked('welcome-enabled', config.enabled || false);
    setSelectValue('welcome-message', config.message || '');
    setChecked('welcome-dm-enabled', config.dmEnabled || false);
    setSelectValue('welcome-dm-message', config.dmMessage || '');
    
    // Buscar canais (requisição separada)
    const channels = await fetchChannels();
    
    // Preencher canais
    const select = document.getElementById('welcome-channel');
    select.innerHTML = createChannelSelect(channels, config.channelId, 'Selecione um canal');
    select.classList.add('channel-select');
    
    console.log(`✅ Welcome: ${channels.length} canais carregados`);
    styleSelects();
}

async function saveWelcome() {
    const config = {
        enabled: document.getElementById('welcome-enabled').checked,
        channelId: document.getElementById('welcome-channel').value,
        message: document.getElementById('welcome-message').value,
        dmEnabled: document.getElementById('welcome-dm-enabled').checked,
        dmMessage: document.getElementById('welcome-dm-message').value
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/welcome`, {
        method: 'POST',
        body: JSON.stringify(config)
    });
    
    if (result && result.success) {
        showAlert('success', 'Sistema de Boas-Vindas configurado!');
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}

async function testWelcome() {
    const channelId = document.getElementById('welcome-channel').value;
    const message = document.getElementById('welcome-message').value;
    
    if (!channelId) {
        showAlert('error', 'Selecione um canal primeiro!');
        return;
    }
    
    const result = await apiRequest(`/api/servers/${guildId}/test-welcome`, {
        method: 'POST',
        body: JSON.stringify({ channelId, message })
    });
    
    if (result && result.success) {
        showAlert('success', 'Mensagem de teste enviada!');
    } else {
        showAlert('error', 'Erro ao enviar mensagem de teste.');
    }
}

// Auto-Reação
async function loadAutoReaction() {
    const config = await apiRequest(`/api/servers/${guildId}/auto-reaction`);
    if (!config) return;
    
    const container = document.getElementById('autoreaction-list');
    
    if (!config.rules || config.rules.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted);">Nenhuma regra configurada.</p>';
        return;
    }
    
    // Buscar canais do servidor (requisição separada)
    console.log('📡 Buscando canais para Auto-Reação...');
    const channels = await fetchChannels();
    
    container.innerHTML = config.rules.map((rule, index) => `
        <div class="rule-item">
            <div>
                <strong>Canal:</strong> ${channels.find(ch => ch.id === rule.channelId)?.name || 'Desconhecido'}
                <br>
                <strong>Emojis:</strong> ${rule.emojis.join(' ')}
            </div>
            <button class="btn btn-danger" onclick="removeAutoReaction(${index})">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');
    console.log(`✅ Auto-Reação: ${channels.length} canais carregados`);
}

// Captcha
async function loadCaptcha() {
    console.log('🔧 loadCaptcha - INICIANDO');
    
    const config = await apiRequest(`/api/servers/${guildId}/captcha`);
    if (!config) return;
    
    console.log('📋 Config do Captcha carregada:', config);
    
    setChecked('captcha-enabled', config.enabled || false);
    setSelectValue('captcha-timeout', config.timeout || 300);
    
    // Buscar canais do servidor (requisição separada)
    console.log('📡 Buscando canais para Captcha...');
    const channels = await fetchChannels();
    
    // Preencher canais
    const channelSelect = document.getElementById('captcha-channel');
    if (channelSelect) {
        channelSelect.innerHTML = createChannelSelect(channels, config.channelId, 'Selecione um canal');
        channelSelect.classList.add('channel-select');
        console.log(`✅ Captcha: Select de canais preenchido com ${channels.length} canais`);
        console.log(`   Canal selecionado: ${config.channelId || 'nenhum'}`);
    } else {
        console.error('❌ Elemento captcha-channel não encontrado!');
    }
    
    // Buscar cargos do servidor (requisição separada)
    console.log('📡 Buscando cargos para Captcha...');
    const roles = await fetchRoles();
    
    // Preencher cargos
    const roleSelect = document.getElementById('captcha-role');
    if (roleSelect) {
        roleSelect.innerHTML = createRoleSelect(roles, config.roleId, 'Selecione um cargo');
        roleSelect.classList.add('role-select');
        console.log(`✅ Captcha: Select de cargos preenchido com ${roles.length} cargos`);
        console.log(`   Cargo selecionado: ${config.roleId || 'nenhum'}`);
    } else {
        console.error('❌ Elemento captcha-role não encontrado!');
    }
    
    console.log('✅ loadCaptcha - CONCLUÍDO');
    styleSelects();
}

async function saveCaptcha() {
    const config = {
        enabled: document.getElementById('captcha-enabled').checked,
        channelId: document.getElementById('captcha-channel').value,
        roleId: document.getElementById('captcha-role').value,
        timeout: parseInt(document.getElementById('captcha-timeout').value)
    };
    
    console.log('💾 Salvando Captcha:', config);
    
    const result = await apiRequest(`/api/servers/${guildId}/captcha`, {
        method: 'POST',
        body: JSON.stringify(config)
    });
    
    console.log('📥 Resposta do servidor:', result);
    
    if (result && result.success) {
        showAlert('success', 'Sistema de Captcha configurado!');
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}

// Calls Temporárias
async function loadTempChannels() {
    const config = await apiRequest(`/api/servers/${guildId}/temp-channels`);
    if (!config) return;
    
    setChecked('tempchannels-enabled', config.enabled || false);
    setInputValue('tempchannels-name', config.channelName || '🔊 {username}\'s channel');
    
    // Buscar dados do servidor
    const serverDataFull = await apiRequest(`/api/servers/${guildId}`);
    const voiceChannels = serverDataFull.channels.filter(ch => ch.type === 2);
    const categories = serverDataFull.channels.filter(ch => ch.type === 4);
    
    // Preencher canais de voz
    const creatorSelect = document.getElementById('tempchannels-creator');
    creatorSelect.innerHTML = '<option value="">Selecione um canal de voz</option>' + 
        voiceChannels.map(ch => `
            <option value="${ch.id}" ${config.creatorChannelId === ch.id ? 'selected' : ''}>
                🔊 ${ch.name}
            </option>
        `).join('');
    
    // Preencher categorias
    const categorySelect = document.getElementById('tempchannels-category');
    categorySelect.innerHTML = '<option value="">Selecione uma categoria</option>' + 
        categories.map(cat => `
            <option value="${cat.id}" ${config.categoryId === cat.id ? 'selected' : ''}>
                📁 ${cat.name}
            </option>
        `).join('');
    console.log(`✅ TempChannels: ${voiceChannels.length} canais de voz, ${categories.length} categorias`);
}

async function saveTempChannels() {
    const config = {
        enabled: document.getElementById('tempchannels-enabled').checked,
        creatorChannelId: document.getElementById('tempchannels-creator').value,
        categoryId: document.getElementById('tempchannels-category').value,
        channelName: document.getElementById('tempchannels-name').value
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/temp-channels`, {
        method: 'POST',
        body: JSON.stringify(config)
    });
    
    if (result && result.success) {
        showAlert('success', 'Calls Temporárias configuradas!');
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}

// Invite Tracker
async function loadInviteTracker() {
    const config = await apiRequest(`/api/servers/${guildId}/invite-tracker`);
    if (!config) return;
    
    setChecked('invitetracker-enabled', config.enabled || false);
    
    // Buscar canais (requisição separada)
    const channels = await fetchChannels();
    
    // Preencher canais
    const select = document.getElementById('invitetracker-channel');
    select.innerHTML = '<option value="">Selecione um canal</option>' + 
        channels.map(ch => `
            <option value="${ch.id}" ${config.announceChannelId === ch.id ? 'selected' : ''}>
                # ${ch.name}
            </option>
        `).join('');
    
    // Carregar estatísticas
    const stats = await apiRequest(`/api/servers/${guildId}/invite-stats`);
    if (stats && stats.stats) {
        const container = document.getElementById('invitetracker-stats');
        const sortedStats = Object.entries(stats.stats).sort((a, b) => b[1] - a[1]);
        
        if (sortedStats.length === 0) {
            container.innerHTML = '<p style="color: var(--text-muted);">Nenhum convite rastreado ainda.</p>';
        } else {
            container.innerHTML = sortedStats.slice(0, 10).map(([userId, count]) => `
                <div class="stat-item">
                    <span><@${userId}></span>
                    <span style="color: var(--success); font-weight: 600;">${count} convites</span>
                </div>
            `).join('');
        }
    }
    console.log(`✅ InviteTracker: ${channels.length} canais carregados`);
}

async function saveInviteTracker() {
    const config = {
        enabled: document.getElementById('invitetracker-enabled').checked,
        announceChannelId: document.getElementById('invitetracker-channel').value
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/invite-tracker`, {
        method: 'POST',
        body: JSON.stringify(config)
    });
    
    if (result && result.success) {
        showAlert('success', 'Invite Tracker configurado! Reinicie o bot para aplicar.');
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}


// ═══════════════════════════════════════════════════════════════════════════
// CATEGORIA 4: TICKETS
// ═══════════════════════════════════════════════════════════════════════════

let ticketsConfig = null;

async function loadTicketsConfig() {
    const config = await apiRequest(`/api/servers/${guildId}/tickets`);
    if (!config) return;
    
    ticketsConfig = config;
}

// Configurações Gerais de Tickets
async function loadTicketConfig() {
    if (!ticketsConfig) await loadTicketsConfig();
    
    const config = ticketsConfig.general;
    setChecked('ticket-enabled', config.enabled || false);
    setChecked('ticket-automention', config.autoMention !== false);
    setChecked('ticket-closereason', config.requireCloseReason !== false);
    
    // Buscar dados do servidor
    const categories = await fetchCategories();
    const roles = await fetchRoles();
    const channels = await fetchChannels();
    
    // Preencher categorias
    const categorySelect = document.getElementById('ticket-category');
    categorySelect.innerHTML = '<option value="">Selecione uma categoria</option>' + 
        categories.map(cat => `
            <option value="${cat.id}" ${config.categoryId === cat.id ? 'selected' : ''}>
                📁 ${cat.name}
            </option>
        `).join('');
    
    // Preencher cargos da staff
    const staffSelect = document.getElementById('ticket-staff');
    staffSelect.innerHTML = '<option value="">Selecione um cargo</option>' + 
        roles.map(role => `
            <option value="${role.id}" ${config.staffRoleId === role.id ? 'selected' : ''}>
                ${role.name}
            </option>
        `).join('');
    
    // Preencher canal de logs
    const logSelect = document.getElementById('ticket-log');
    logSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
        channels.map(ch => `
            <option value="${ch.id}" ${config.logChannelId === ch.id ? 'selected' : ''}>
                # ${ch.name}
            </option>
        `).join('');
    console.log(`✅ TicketConfig: ${categories.length} categorias, ${roles.length} cargos, ${channels.length} canais`);
}

async function saveTicketConfig() {
    const config = {
        enabled: document.getElementById('ticket-enabled').checked,
        categoryId: document.getElementById('ticket-category').value,
        staffRoleId: document.getElementById('ticket-staff').value,
        autoMention: document.getElementById('ticket-automention').checked,
        requireCloseReason: document.getElementById('ticket-closereason').checked,
        logChannelId: document.getElementById('ticket-log').value
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/tickets/general`, {
        method: 'POST',
        body: JSON.stringify({ config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Configurações de Tickets salvas!');
        ticketsConfig.general = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}

// Gerenciar Painéis de Tickets
async function loadTicketPanels() {
    if (!ticketsConfig) await loadTicketsConfig();
    
    // Buscar canais (requisição separada)
    const channels = await fetchChannels();
    
    // Preencher select de canais para criar painel
    const panelChannelSelect = document.getElementById('panel-channel');
    if (panelChannelSelect) {
        panelChannelSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
            channels.map(ch => `
                <option value="${ch.id}">
                    # ${ch.name}
                </option>
            `).join('');
    }
    
    const container = document.getElementById('ticket-panels-list');
    const panels = ticketsConfig.panels || [];
    
    if (panels.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted);">Nenhum painel criado ainda.</p>';
        return;
    }
    
    container.innerHTML = panels.map(panel => {
        const channel = channels.find(ch => ch.id === panel.channelId);
        return `
            <div class="panel-item">
                <div>
                    <strong>${panel.name}</strong>
                    <br>
                    <small style="color: var(--text-muted);">
                        Canal: ${channel ? `#${channel.name}` : 'Desconhecido'} | 
                        Tipo: ${panel.type === 'button' ? 'Botão' : 'Menu'}
                    </small>
                </div>
                <button class="btn btn-danger" onclick="deleteTicketPanel('${panel.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
    }).join('');
    console.log(`✅ TicketPanels: ${channels.length} canais carregados`);
}

async function createTicketPanel() {
    const name = document.getElementById('panel-name').value.trim();
    const channelId = document.getElementById('panel-channel').value;
    const type = document.getElementById('panel-type').value;
    
    if (!name || !channelId) {
        showAlert('error', 'Preencha todos os campos!');
        return;
    }
    
    const result = await apiRequest(`/api/servers/${guildId}/tickets/panels`, {
        method: 'POST',
        body: JSON.stringify({ name, channelId, type, options: [] })
    });
    
    if (result && result.success) {
        showAlert('success', 'Painel de ticket criado!');
        setInputValue('panel-name', '');
        await loadTicketsConfig();
        await loadTicketPanels();
    } else {
        showAlert('error', result.error || 'Erro ao criar painel.');
    }
}

async function deleteTicketPanel(panelId) {
    if (!confirm('Tem certeza que deseja deletar este painel?')) return;
    
    const result = await apiRequest(`/api/servers/${guildId}/tickets/panels/${panelId}`, {
        method: 'DELETE'
    });
    
    if (result && result.success) {
        showAlert('success', 'Painel deletado!');
        await loadTicketsConfig();
        await loadTicketPanels();
    } else {
        showAlert('error', 'Erro ao deletar painel.');
    }
}

// Tickets Ativos
async function loadActiveTickets() {
    const result = await apiRequest(`/api/servers/${guildId}/tickets/active`);
    if (!result) return;
    
    const container = document.getElementById('active-tickets-list');
    const tickets = result.tickets || [];
    
    if (tickets.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted);">Nenhum ticket ativo no momento.</p>';
        return;
    }
    
    container.innerHTML = tickets.map(ticket => `
        <div class="ticket-item">
            <div>
                <strong>#${ticket.channelName}</strong>
                <br>
                <small style="color: var(--text-muted);">
                    Usuário: <@${ticket.userId}> | 
                    Criado: ${new Date(ticket.createdAt).toLocaleString('pt-BR')}
                </small>
            </div>
        </div>
    `).join('');
}

// Avaliações
async function loadTicketRatings() {
    if (!ticketsConfig) await loadTicketsConfig();
    
    const config = ticketsConfig.ratings;
    setChecked('ratings-enabled', config.enabled || false);
    
    // Buscar canais (requisição separada)
    const channels = await fetchChannels();
    
    // Preencher canal de feedback
    const feedbackSelect = document.getElementById('ratings-channel');
    feedbackSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
        channels.map(ch => `
            <option value="${ch.id}" ${config.feedbackChannelId === ch.id ? 'selected' : ''}>
                # ${ch.name}
            </option>
        `).join('');
    
    // Carregar estatísticas
    const result = await apiRequest(`/api/servers/${guildId}/tickets/ratings`);
    if (result && result.stats) {
        const statsContainer = document.getElementById('ratings-stats');
        statsContainer.innerHTML = `
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-star"></i></div>
                <div class="stat-value">${result.stats.average}</div>
                <div class="stat-label">Média de Avaliação</div>
            </div>
            <div class="stat-box">
                <div class="stat-icon"><i class="fas fa-ticket-alt"></i></div>
                <div class="stat-value">${result.stats.total}</div>
                <div class="stat-label">Total de Avaliações</div>
            </div>
        `;
        
        // Últimas avaliações
        const ratingsContainer = document.getElementById('recent-ratings');
        if (result.ratings && result.ratings.length > 0) {
            ratingsContainer.innerHTML = result.ratings.slice(-10).reverse().map(rating => `
                <div class="rating-item">
                    <div>
                        ${'⭐'.repeat(rating.rating)}
                        <br>
                        <small style="color: var(--text-muted);">
                            ${rating.comment || 'Sem comentário'} - 
                            ${new Date(rating.timestamp).toLocaleString('pt-BR')}
                        </small>
                    </div>
                </div>
            `).join('');
        } else {
            ratingsContainer.innerHTML = '<p style="color: var(--text-muted);">Nenhuma avaliação ainda.</p>';
        }
    }
    console.log(`✅ TicketRatings: ${channels.length} canais carregados`);
}

async function saveTicketRatings() {
    const config = {
        enabled: document.getElementById('ratings-enabled').checked,
        feedbackChannelId: document.getElementById('ratings-channel').value
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/tickets/ratings`, {
        method: 'POST',
        body: JSON.stringify({ config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Configurações de Avaliações salvas!');
        ticketsConfig.ratings = config;
    } else {
        showAlert('error', 'Erro ao salvar configurações.');
    }
}


// ═══════════════════════════════════════════════════════════════════════════
// CATEGORIAS 5, 6, 7, 8: COMUNIDADE, ENTRETENIMENTO, VIP, FERRAMENTAS
// ═══════════════════════════════════════════════════════════════════════════

let communityConfig = null;
let entertainmentConfig = null;
let vipConfig = null;
let toolsConfig = null;

// COMUNIDADE - Sugestões
async function loadSuggestions() {
    if (!communityConfig) {
        communityConfig = await apiRequest(`/api/servers/${guildId}/community`);
    }
    const config = communityConfig.suggestions;
    setChecked('suggestions-enabled', config.enabled || false);
    
    // Buscar canais (requisição separada)
    const channels = await fetchChannels();
    
    const channelSelect = document.getElementById('suggestions-channel');
    channelSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
        channels.map(ch => `<option value="${ch.id}" ${config.channelId === ch.id ? 'selected' : ''}># ${ch.name}</option>`).join('');
    
    const approvedSelect = document.getElementById('suggestions-approved');
    approvedSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
        channels.map(ch => `<option value="${ch.id}" ${config.approvedChannelId === ch.id ? 'selected' : ''}># ${ch.name}</option>`).join('');
    console.log(`✅ Suggestions: ${channels.length} canais carregados`);
}

async function saveSuggestions() {
    const config = {
        enabled: document.getElementById('suggestions-enabled').checked,
        channelId: document.getElementById('suggestions-channel').value,
        approvedChannelId: document.getElementById('suggestions-approved').value,
        reviewRoleId: ''
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/community`, {
        method: 'POST',
        body: JSON.stringify({ section: 'suggestions', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Sistema de Sugestões configurado!');
        communityConfig.suggestions = config;
    } else {
        showAlert('error', 'Erro ao salvar.');
    }
}

// COMUNIDADE - Verificação
async function loadVerification() {
    if (!communityConfig) {
        communityConfig = await apiRequest(`/api/servers/${guildId}/community`);
    }
    const config = communityConfig.verification;
    setChecked('verification-enabled', config.enabled || false);
    
    // Buscar canais e cargos (requisições separadas)
    const channels = await fetchChannels();
    const roles = await fetchRoles();
    
    const channelSelect = document.getElementById('verification-channel');
    channelSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
        channels.map(ch => `<option value="${ch.id}" ${config.channelId === ch.id ? 'selected' : ''}># ${ch.name}</option>`).join('');
    
    const roleSelect = document.getElementById('verification-role');
    roleSelect.innerHTML = '<option value="">Selecione um cargo</option>' + 
        roles.map(role => `<option value="${role.id}" ${config.roleId === role.id ? 'selected' : ''}>${role.name}</option>`).join('');
    console.log(`✅ Verification: ${channels.length} canais, ${roles.length} cargos`);
}

async function saveVerification() {
    const config = {
        enabled: document.getElementById('verification-enabled').checked,
        channelId: document.getElementById('verification-channel').value,
        roleId: document.getElementById('verification-role').value,
        method: 'button'
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/community`, {
        method: 'POST',
        body: JSON.stringify({ section: 'verification', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Sistema de Verificação configurado!');
        communityConfig.verification = config;
    } else {
        showAlert('error', 'Erro ao salvar.');
    }
}

// VIP - Sistema VIP
async function loadVIP() {
    if (!vipConfig) {
        vipConfig = await apiRequest(`/api/servers/${guildId}/vip`);
    }
    const config = vipConfig.vip;
    setChecked('vip-enabled', config.enabled || false);
    setSelectValue('vip-duration', config.duration || 30);
    
    // Buscar cargos (requisição separada)
    const roles = await fetchRoles();
    
    const roleSelect = document.getElementById('vip-role');
    roleSelect.innerHTML = '<option value="">Selecione um cargo</option>' + 
        roles.map(role => `<option value="${role.id}" ${config.roleId === role.id ? 'selected' : ''}>${role.name}</option>`).join('');
    console.log(`✅ VIP: ${roles.length} cargos carregados`);
}

async function saveVIP() {
    const config = {
        enabled: document.getElementById('vip-enabled').checked,
        roleId: document.getElementById('vip-role').value,
        duration: parseInt(document.getElementById('vip-duration').value)
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/vip`, {
        method: 'POST',
        body: JSON.stringify({ section: 'vip', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Sistema VIP configurado!');
        vipConfig.vip = config;
    } else {
        showAlert('error', 'Erro ao salvar.');
    }
}

// VIP - VIP Família
async function loadVIPFamily() {
    if (!vipConfig) {
        vipConfig = await apiRequest(`/api/servers/${guildId}/vip`);
    }
    const config = vipConfig.vipFamily;
    setChecked('vipfamily-enabled', config.enabled || false);
    setSelectValue('vipfamily-maxmembers', config.maxMembers || 5);
    
    // Buscar cargos e categorias (requisições separadas)
    const roles = await fetchRoles();
    const categories = await fetchCategories();
    
    const roleSelect = document.getElementById('vipfamily-role');
    roleSelect.innerHTML = '<option value="">Selecione um cargo</option>' + 
        roles.map(role => `<option value="${role.id}" ${config.roleId === role.id ? 'selected' : ''}>${role.name}</option>`).join('');
    
    const categorySelect = document.getElementById('vipfamily-category');
    categorySelect.innerHTML = '<option value="">Selecione uma categoria</option>' + 
        categories.map(cat => `<option value="${cat.id}" ${config.categoryId === cat.id ? 'selected' : ''}>📁 ${cat.name}</option>`).join('');
    console.log(`✅ VIPFamily: ${roles.length} cargos, ${categories.length} categorias`);
}

async function saveVIPFamily() {
    const config = {
        enabled: document.getElementById('vipfamily-enabled').checked,
        roleId: document.getElementById('vipfamily-role').value,
        categoryId: document.getElementById('vipfamily-category').value,
        maxMembers: parseInt(document.getElementById('vipfamily-maxmembers').value)
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/vip`, {
        method: 'POST',
        body: JSON.stringify({ section: 'vipFamily', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'VIP Família configurado!');
        vipConfig.vipFamily = config;
    } else {
        showAlert('error', 'Erro ao salvar.');
    }
}

// ECONOMIA
async function loadEconomy() {
    if (!vipConfig) {
        vipConfig = await apiRequest(`/api/servers/${guildId}/vip`);
    }
    const config = vipConfig.economy;
    setChecked('economy-enabled', config.enabled || false);
    setInputValue('economy-name', config.currencyName || 'Coins');
    setInputValue('economy-emoji', config.currencyEmoji || '💰');
    setSelectValue('economy-daily', config.dailyAmount || 100);
}

async function saveEconomy() {
    const config = {
        enabled: document.getElementById('economy-enabled').checked,
        currencyName: document.getElementById('economy-name').value,
        currencyEmoji: document.getElementById('economy-emoji').value,
        dailyAmount: parseInt(document.getElementById('economy-daily').value)
    };
    
    const result = await apiRequest(`/api/servers/${guildId}/vip`, {
        method: 'POST',
        body: JSON.stringify({ section: 'economy', config })
    });
    
    if (result && result.success) {
        showAlert('success', 'Sistema de Economia configurado!');
        vipConfig.economy = config;
    } else {
        showAlert('error', 'Erro ao salvar.');
    }
}

// EMBED MAKER
async function loadEmbedMaker() {
    // Buscar canais (requisição separada)
    const channels = await fetchChannels();
    
    // Preencher select de canais para embed maker
    const embedChannelSelect = document.getElementById('embed-channel');
    if (embedChannelSelect) {
        embedChannelSelect.innerHTML = '<option value="">Selecione um canal</option>' + 
            channels.map(ch => `
                <option value="${ch.id}">
                    # ${ch.name}
                </option>
            `).join('');
        console.log(`✅ EmbedMaker: ${channels.length} canais carregados`);
    }
}

async function sendEmbed() {
    const title = document.getElementById('embed-title').value;
    const description = document.getElementById('embed-description').value;
    const imageUrl = document.getElementById('embed-image').value;
    const channelId = document.getElementById('embed-channel').value;
    
    if (!channelId) {
        showAlert('error', 'Selecione um canal!');
        return;
    }
    
    const result = await apiRequest(`/api/servers/${guildId}/send-embed`, {
        method: 'POST',
        body: JSON.stringify({ channelId, title, description, imageUrl, color: '#ffffff' })
    });
    
    if (result && result.success) {
        showAlert('success', 'Embed enviada com sucesso!');
        setInputValue('embed-title', '');
        setInputValue('embed-description', '');
        setSelectValue('embed-image', '');
    } else {
        showAlert('error', 'Erro ao enviar embed.');
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// PERMISSÕES DO PAINEL
// ═══════════════════════════════════════════════════════════════════════════

let permissionsData = null;

async function loadPermissions() {
    console.log('🔐 loadPermissions() - INICIANDO');
    
    try {
        const data = await apiRequest(`/api/servers/${guildId}/dashboard-permissions`);
        if (!data) {
            console.error('❌ Erro ao carregar permissões');
            return;
        }
        
        permissionsData = data;
        console.log('✅ Permissões carregadas:', permissionsData);
        
        // Renderizar lista de usuários
        const container = document.getElementById('permissions-list');
        
        if (!permissionsData.allowedUsers || permissionsData.allowedUsers.length === 0) {
            container.innerHTML = `
                <div style="padding: 1.5rem; text-align: center; color: var(--text-muted); background: rgba(255, 255, 255, 0.02); border-radius: 12px;">
                    <i class="fas fa-users" style="font-size: 2rem; margin-bottom: 0.5rem; opacity: 0.5;"></i>
                    <p>Nenhum usuário adicional com acesso.</p>
                    <p style="font-size: 0.85rem; margin-top: 0.5rem;">Apenas o dono do servidor pode acessar o painel.</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = permissionsData.allowedUsers.map(userId => `
            <div class="permission-item" style="display: flex; align-items: center; justify-content: space-between; padding: 1rem; background: rgba(255, 255, 255, 0.02); border-radius: 12px; margin-bottom: 0.75rem;">
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05)); display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-user" style="color: rgba(255, 255, 255, 0.6);"></i>
                    </div>
                    <div>
                        <div style="font-weight: 600; color: var(--text-primary);">${userId}</div>
                        <div style="font-size: 0.85rem; color: var(--text-muted);">Acesso ao painel</div>
                    </div>
                </div>
                <button class="btn btn-danger" onclick="removePermission('${userId}')" style="padding: 0.5rem 1rem;">
                    <i class="fas fa-trash"></i>
                    Remover
                </button>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('❌ Erro ao carregar permissões:', error);
        showAlert('error', 'Erro ao carregar permissões');
    }
}

async function addPermission() {
    console.log('➕ addPermission() - INICIANDO');
    
    const userIdInput = document.getElementById('perm-userid');
    const userId = userIdInput.value.trim();
    
    if (!userId) {
        showAlert('error', 'Digite um Discord User ID válido!');
        return;
    }
    
    // Validar formato básico (deve ser numérico e ter 17-19 dígitos)
    if (!/^\d{17,19}$/.test(userId)) {
        showAlert('error', 'Discord User ID inválido! Deve conter apenas números (17-19 dígitos).');
        return;
    }
    
    try {
        const result = await apiRequest(`/api/servers/${guildId}/dashboard-permissions/add`, {
            method: 'POST',
            body: JSON.stringify({ userId })
        });
        
        if (result && result.success) {
            showAlert('success', 'Usuário adicionado com sucesso!');
            userIdInput.value = '';
            await loadPermissions();
        } else {
            showAlert('error', result.error || 'Erro ao adicionar usuário');
        }
    } catch (error) {
        console.error('❌ Erro ao adicionar permissão:', error);
        showAlert('error', 'Erro ao adicionar usuário');
    }
}

async function removePermission(userId) {
    console.log('🗑️ removePermission() - Removendo:', userId);
    
    if (!confirm(`Tem certeza que deseja remover o acesso do usuário ${userId}?`)) {
        return;
    }
    
    try {
        const result = await apiRequest(`/api/servers/${guildId}/dashboard-permissions/${userId}`, {
            method: 'DELETE'
        });
        
        if (result && result.success) {
            showAlert('success', 'Usuário removido com sucesso!');
            await loadPermissions();
        } else {
            showAlert('error', result.error || 'Erro ao remover usuário');
        }
    } catch (error) {
        console.error('❌ Erro ao remover permissão:', error);
        showAlert('error', 'Erro ao remover usuário');
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// FUNÇÕES FALTANTES (STUBS)
// ═══════════════════════════════════════════════════════════════════════════

async function loadAntiSpam() {
    console.log('⚠️ loadAntiSpam - Função ainda não implementada');
}

async function loadBackup() {
    console.log('⚠️ loadBackup - Função ainda não implementada');
}

async function loadAutoMessage() {
    console.log('⚠️ loadAutoMessage - Função ainda não implementada');
}

async function loadCounters() {
    console.log('⚠️ loadCounters - Função ainda não implementada');
}

async function loadGiveaways() {
    console.log('⚠️ loadGiveaways - Função ainda não implementada');
}

async function loadForms() {
    console.log('⚠️ loadForms - Função ainda não implementada');
}

async function loadSocial() {
    console.log('⚠️ loadSocial - Função ainda não implementada');
}

async function loadGames() {
    console.log('⚠️ loadGames - Função ainda não implementada');
}

async function loadTools() {
    console.log('⚠️ loadTools - Função ainda não implementada');
}
