// Local-only persistence for simulation records. Own key namespace; never sent anywhere.
const KEY = 'civic-signal:sim:v1';

const safeStorage = () => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

export function loadSim() {
  const ls = safeStorage();
  if (!ls) return { scenarios: [], runs: [] };
  try {
    const parsed = JSON.parse(ls.getItem(KEY) || '{}');
    return { scenarios: parsed.scenarios ?? [], runs: parsed.runs ?? [] };
  } catch { return { scenarios: [], runs: [] }; }
}

export function saveSim(data) {
  const ls = safeStorage();
  if (!ls) return false;
  ls.setItem(KEY, JSON.stringify({ scenarios: data.scenarios.slice(-20), runs: data.runs.slice(-20) }));
  return true;
}

export const clearSim = () => safeStorage()?.removeItem(KEY);
export const SIM_STORAGE_KEY = KEY;
