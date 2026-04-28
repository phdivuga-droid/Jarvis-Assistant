const SERVER_START = Date.now();
let cpuPhase = Math.random() * Math.PI * 2;
let memPhase = Math.random() * Math.PI * 2;
let netPhase = Math.random() * Math.PI * 2;

function smooth(base: number, amplitude: number, phase: number): number {
  const t = Date.now() / 1000;
  return Math.max(0, Math.min(100, base + Math.sin(t * 0.4 + phase) * amplitude));
}

export function simulatedMetrics() {
  return {
    cpuLoad: Math.round(smooth(28, 18, cpuPhase)),
    memoryLoad: Math.round(smooth(42, 12, memPhase)),
    networkLoad: Math.round(smooth(15, 25, netPhase)),
    coreTemp: Math.round(38 + Math.sin(Date.now() / 5000) * 4 + Math.random() * 2),
  };
}

export function uptimeSeconds(): number {
  return Math.floor((Date.now() - SERVER_START) / 1000);
}
