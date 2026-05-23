// Funções auxiliares para detecção de spam

function normalizeText(text) {
  text = text.toLowerCase().trim();
  // Normalização Unicode (remoção de acentos)
  text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Remove URLs
  text = text.replace(/https?:\/\/\S+/g, ' URL ');
  // Remove caracteres especiais
  text = text.replace(/[^a-z0-9\s]/g, ' ');
  // Normaliza espaços
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

function similarity(a, b) {
  if (!a || !b) return 0.0;
  
  const matrix = [];
  const aLen = a.length;
  const bLen = b.length;

  for (let i = 0; i <= bLen; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= aLen; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= bLen; i++) {
    for (let j = 1; j <= aLen; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  const distance = matrix[bLen][aLen];
  const maxLen = Math.max(aLen, bLen);
  return maxLen === 0 ? 1.0 : 1.0 - distance / maxLen;
}

function extractDomains(content) {
  const domainPattern = /^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;
  const matches = content.match(/\S+/g) || [];
  const domains = [];

  for (let item of matches) {
    let value = item.replace(/[<>\[\](){}\"'`.,!?;]/g, '');
    if (!value) continue;

    let parsedValue;
    if (value.startsWith('http://') || value.startsWith('https://')) {
      parsedValue = value;
    } else if (value.startsWith('www.') || domainPattern.test(value)) {
      parsedValue = `http://${value}`;
    } else {
      continue;
    }

    try {
      let host = new URL(parsedValue).hostname.toLowerCase();
      if (!host) continue;
      host = host.split(':')[0];
      if (host.startsWith('www.')) {
        host = host.substring(4);
      }
      domains.push(host);
    } catch (err) {
      continue;
    }
  }

  return domains;
}

function isAllowedDomain(domain, allowedDomains) {
  for (const allowed of allowedDomains) {
    if (domain === allowed || domain.endsWith(`.${allowed}`)) {
      return true;
    }
  }
  return false;
}

module.exports = {
  normalizeText,
  similarity,
  extractDomains,
  isAllowedDomain,
};
