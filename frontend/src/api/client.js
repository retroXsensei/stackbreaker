export const API_BASE = 'http://127.0.0.1:8080';

export class ApiError extends Error {
  constructor(code, message, status = 0) {
    super(message || 'Request failed.');
    this.name = 'ApiError';
    this.ok = false;
    this.code = code || 'INTERNAL_ERROR';
    this.error = message || 'Request failed.';
    this.status = status;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const fetchOptions = {
    method: options.method || 'GET',
    headers: {},
    signal: options.signal,
  };

  if (options.body !== undefined) {
    fetchOptions.headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } catch {
    throw new ApiError(
      'OFFLINE',
      `Cannot reach STACKBREAKER C++ backend at ${API_BASE}. Start backend/stackbreaker_server.exe or run ./dev.ps1.`,
      0
    );
  }

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(
        'INTERNAL_ERROR',
        `Unexpected non-JSON response (HTTP ${response.status}).`,
        response.status
      );
    }
  }

  if (!response.ok || !data || data.ok === false) {
    throw new ApiError(
      data?.code || (response.status >= 500 ? 'INTERNAL_ERROR' : 'HTTP_ERROR'),
      data?.error || `Server returned HTTP ${response.status}.`,
      response.status
    );
  }

  return data;
}

export async function checkHealth(signal) {
  return request('/api/health', { method: 'GET', signal });
}

export async function getGameState() {
  return request('/api/game/state', { method: 'GET' });
}

export async function startNewGame(playerName, seed) {
  const body = { playerName };
  if (seed !== undefined && seed !== null && String(seed).trim() !== '') {
    const parsed = Number.parseInt(String(seed).trim(), 10);
    if (!Number.isNaN(parsed)) {
      body.seed = parsed;
    }
  }
  return request('/api/game/new', { method: 'POST', body });
}

export async function moveMap(nodeId) {
  return request('/api/map/move', { method: 'POST', body: { nodeId } });
}

export async function sortHand(by, algo) {
  return request('/api/hand/sort', { method: 'POST', body: { by, algo } });
}

export async function playHand(indices) {
  return request('/api/hand/play', { method: 'POST', body: { indices } });
}

export async function discardHand(indices) {
  return request('/api/hand/discard', { method: 'POST', body: { indices } });
}

export async function swapRelics(indexA, indexB) {
  return request('/api/relic/swap', { method: 'POST', body: { indexA, indexB } });
}

export async function buyShopItem(slot) {
  return request('/api/shop/buy', { method: 'POST', body: { slot } });
}

export async function saveLeaderboard(playerName, score) {
  return request('/api/leaderboard/save', {
    method: 'POST',
    body: { playerName, score },
  });
}

export async function traverseCodex(mode) {
  return request(`/api/codex/traverse?mode=${encodeURIComponent(mode)}`, {
    method: 'GET',
  });
}

export async function runXrayBenchmark(size) {
  return request('/api/xray/benchmark', { method: 'POST', body: { size } });
}
