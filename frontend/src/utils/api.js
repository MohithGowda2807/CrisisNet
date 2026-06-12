export const API_BASE_URL = 'http://localhost:8000/api';
const BASE_URL = 'http://localhost:8000';

export async function checkHealth() {
  try {
    const res = await fetch(`${BASE_URL}/health`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'ok';
  } catch {
    return false;
  }
}

export async function fetchCities() {
  const res = await fetch(`${API_BASE_URL}/graph/cities`);
  if (!res.ok) throw new Error('Network response was not ok');
  return res.json();
}

export async function runSimulation(payload) {
  const res = await fetch(`${API_BASE_URL}/simulation/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = 'Simulation failed on the server.';
    try { const err = await res.json(); detail = err.detail || detail; } catch {}
    throw new Error(detail);
  }
  return res.json();
}

export async function getAlgorithms() {
  const res = await fetch(`${API_BASE_URL}/benchmark/algorithms`);
  if (!res.ok) throw new Error('Network response was not ok');
  return res.json();
}

export async function runBenchmark(payload) {
  const res = await fetch(`${API_BASE_URL}/benchmark/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = 'Benchmark failed on the server.';
    try { const err = await res.json(); detail = err.detail || detail; } catch {}
    throw new Error(detail);
  }
  return res.json();
}
