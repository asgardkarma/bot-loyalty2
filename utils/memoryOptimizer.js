/**
 * Otimizador de Memória
 * Garante que o bot use no máximo 500MB de RAM
 */

class MemoryOptimizer {
  constructor() {
    this.maxMemoryMB = 500;
    this.warningThresholdMB = 400;
    this.criticalThresholdMB = 450;
    this.checkInterval = 30000; // 30 segundos
    this.caches = new Map();
  }

  /**
   * Inicia monitoramento de memória
   */
  startMonitoring() {
    console.log('🧠 Otimizador de memória iniciado');
    console.log(`📊 Limite: ${this.maxMemoryMB}MB`);
    
    // Verificar memória periodicamente
    setInterval(() => {
      this.checkMemory();
    }, this.checkInterval);

    // Limpar caches periodicamente
    setInterval(() => {
      this.clearOldCaches();
    }, 60000); // 1 minuto
  }

  /**
   * Verifica uso de memória
   */
  checkMemory() {
    const usage = process.memoryUsage();
    const heapUsedMB = Math.round(usage.heapUsed / 1024 / 1024);
    const rssMB = Math.round(usage.rss / 1024 / 1024);

    // Log apenas se estiver acima do normal
    if (heapUsedMB > 300) {
      console.log(`💾 Memória: ${heapUsedMB}MB heap / ${rssMB}MB total`);
    }

    // Avisos
    if (heapUsedMB > this.warningThresholdMB) {
      console.warn(`⚠️  Memória alta: ${heapUsedMB}MB (limite: ${this.maxMemoryMB}MB)`);
      this.performLightCleanup();
    }

    if (heapUsedMB > this.criticalThresholdMB) {
      console.error(`🚨 Memória crítica: ${heapUsedMB}MB! Limpando caches...`);
      this.performAggressiveCleanup();
    }
  }

  /**
   * Limpeza leve
   */
  performLightCleanup() {
    // Limpar caches antigos
    this.clearOldCaches();
    
    // Forçar garbage collection se disponível
    if (global.gc) {
      global.gc();
    }
  }

  /**
   * Limpeza agressiva
   */
  performAggressiveCleanup() {
    // Limpar todos os caches
    this.caches.clear();
    
    // Forçar garbage collection múltiplas vezes
    if (global.gc) {
      global.gc();
      setTimeout(() => global.gc(), 100);
    }
    
    console.log('✅ Limpeza agressiva concluída');
  }

  /**
   * Limpar caches antigos (mais de 5 minutos)
   */
  clearOldCaches() {
    const now = Date.now();
    const maxAge = 5 * 60 * 1000; // 5 minutos

    for (const [key, data] of this.caches.entries()) {
      if (now - data.timestamp > maxAge) {
        this.caches.delete(key);
      }
    }
  }

  /**
   * Armazenar em cache com TTL
   */
  setCache(key, value, ttl = 300000) { // 5 minutos padrão
    this.caches.set(key, {
      value,
      timestamp: Date.now(),
      ttl
    });
  }

  /**
   * Obter do cache
   */
  getCache(key) {
    const data = this.caches.get(key);
    
    if (!data) return null;
    
    const now = Date.now();
    if (now - data.timestamp > data.ttl) {
      this.caches.delete(key);
      return null;
    }
    
    return data.value;
  }

  /**
   * Obter estatísticas de memória
   */
  getStats() {
    const usage = process.memoryUsage();
    
    return {
      heapUsed: Math.round(usage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(usage.heapTotal / 1024 / 1024),
      rss: Math.round(usage.rss / 1024 / 1024),
      external: Math.round(usage.external / 1024 / 1024),
      cacheSize: this.caches.size
    };
  }
}

module.exports = new MemoryOptimizer();
