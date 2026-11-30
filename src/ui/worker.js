// Genera la descarga completa fuera del hilo principal: la página no se congela con muchos registros.
import { normalizeConfig, streamOutput } from '../core/config.js';

const BOM = String.fromCharCode(0xfeff);

self.onmessage = (event) => {
  const { id, config, bom } = event.data;
  try {
    const plan = normalizeConfig(config);
    const parts = [];
    let first = true;
    for (const chunk of streamOutput(plan)) {
      parts.push(first && bom && typeof chunk === 'string' ? BOM + chunk : chunk);
      first = false;
    }
    self.postMessage({ id, ok: true, parts });
  } catch (err) {
    self.postMessage({ id, ok: false, message: err.message });
  }
};
