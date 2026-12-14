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
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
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
    const trimmed = String(seed).trim();
    if (/^-?\d+$/.test(trimmed)) {
      const big = BigInt(trimmed);
      const maxBig = BigInt(Number.MAX_SAFE_INTEGER);
      const clamped = big > maxBig ? maxBig : big < -maxBig ? -maxBig : big;
      body.seed = Number(clamped);
    } else if (typeof seed === 'number' && Number.isFinite(seed)) {
      const trunc = Math.trunc(seed);
      body.seed = Math.max(-Number.MAX_SAFE_INTEGER, Math.min(Number.MAX_SAFE_INTEGER, trunc));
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

export async function previewHand(indices, signal) {
  return request('/api/hand/preview', { method: 'POST', body: { indices }, signal });
}

export async function playHand(indices, stance = 'STRIKE') {
  return request('/api/hand/play', { method: 'POST', body: { indices, stance } });
}

export async function discardHand(indices) {
  return request('/api/hand/discard', { method: 'POST', body: { indices } });
}

export async function holdPush(index) {
  return request('/api/hand/hold/push', { method: 'POST', body: { index } });
}

export async function holdPop() {
  return request('/api/hand/hold/pop', { method: 'POST', body: {} });
}

export async function swapRelics(indexA, indexB) {
  return request('/api/relic/swap', { method: 'POST', body: { indexA, indexB } });
}

export async function buyShopItem(slot) {
  return request('/api/shop/buy', { method: 'POST', body: { slot } });
}

export async function shopPruneCard(cardId) {
  return request('/api/shop/prune', { method: 'POST', body: { cardId } });
}

export async function claimReward(choice, skip = false) {
  const body = skip ? { skip: true } : { choice, skip: false };
  return request('/api/reward/claim', { method: 'POST', body });
}

export async function campfireAction(action, cardId) {
  const body = action === 'PRUNE' ? { action, cardId } : { action };
  return request('/api/campfire/action', { method: 'POST', body });
}

export async function chooseEvent(choice) {
  return request('/api/event/choose', { method: 'POST', body: { choice } });
}

export async function leaveEvent() {
  return request('/api/event/leave', { method: 'POST', body: {} });
}

export async function saveLeaderboard(playerName, score) {
  return request('/api/leaderboard/save', {
    method: 'POST',
    body: { playerName, score },
  });
}

export async function traverseCodex(mode, signal) {
  return request(`/api/codex/traverse?mode=${encodeURIComponent(mode)}`, {
    method: 'GET',
    signal,
  });
}

export async function runXrayBenchmark(size) {
  return request('/api/xray/benchmark', { method: 'POST', body: { size } });
}
