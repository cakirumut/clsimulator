import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FOOTBALL_DATA_BASE = 'https://api.football-data.org/v4';
const CL_CACHE_TTL_MS = 30 * 60 * 1000;
const TEAM_CACHE_TTL_MS = 60 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 10 * 1000;

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

interface ClTeamsPayload {
  season?: string;
  teams: unknown[];
}

let clCache: CacheEntry<ClTeamsPayload> | null = null;
let lastClAttemptAt = 0;
const teamCache = new Map<string, CacheEntry<unknown>>();

function getApiKey(): string {
  return (process.env.FOOTBALL_DATA_API_KEY ?? '').trim();
}

async function fetchFootballDataJson(apiPath: string, apiKey: string): Promise<{
  ok: boolean;
  status: number;
  data?: Record<string, unknown>;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${FOOTBALL_DATA_BASE}${apiPath}`, {
      headers: {
        'X-Auth-Token': apiKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    const json = (await res.json()) as Record<string, unknown>;
    return { ok: true, status: res.status, data: json };
  } catch {
    return { ok: false, status: 503 };
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Fetch participating UEFA Champions League teams & crests (plus squads if returned)
  app.get('/api/football-data/cl-teams', async (req: Request, res: Response) => {
    const apiKey = getApiKey();
    if (!apiKey) {
      res.json({
        configured: false,
        source: 'local',
        teams: [],
        syncedAt: null,
        message: 'FOOTBALL_DATA_API_KEY tanımlı değil; yerleşik kadro ve doğrulanmış logolar kullanılıyor.',
      });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    const now = Date.now();
    if (clCache && !forceRefresh && now - clCache.fetchedAt < CL_CACHE_TTL_MS) {
      res.json({
        configured: true,
        source: 'football-data',
        cached: true,
        syncedAt: new Date(clCache.fetchedAt).toISOString(),
        season: clCache.data.season,
        teams: clCache.data.teams,
      });
      return;
    }

    if (forceRefresh && clCache && now - lastClAttemptAt < REFRESH_COOLDOWN_MS) {
      res.json({
        configured: true,
        source: 'football-data',
        cached: true,
        syncedAt: new Date(clCache.fetchedAt).toISOString(),
        season: clCache.data.season,
        teams: clCache.data.teams,
      });
      return;
    }

    lastClAttemptAt = now;
    const upstream = await fetchFootballDataJson('/competitions/CL/teams', apiKey);
    if (!upstream.ok || !upstream.data) {
      res.json({
        configured: true,
        source: clCache ? 'football-data' : 'local',
        cached: Boolean(clCache),
        syncedAt: clCache ? new Date(clCache.fetchedAt).toISOString() : null,
        season: clCache?.data.season,
        teams: clCache?.data.teams ?? [],
        warning:
          upstream.status === 429
            ? 'football-data.org hız sınırına ulaşıldı; kısa süre sonra tekrar deneyin.'
            : upstream.status === 401 || upstream.status === 403
              ? 'football-data.org API anahtarı geçersiz veya Şampiyonlar Ligi yetkisi kapalı.'
              : 'football-data.org bağlantısı geçici olarak kurulamadı.',
      });
      return;
    }

    const rawTeams = Array.isArray(upstream.data.teams) ? upstream.data.teams : [];
    const seasonObj = upstream.data.season as Record<string, unknown> | undefined;
    const startDate = typeof seasonObj?.startDate === 'string' ? seasonObj.startDate.slice(0, 4) : '';
    const endDate = typeof seasonObj?.endDate === 'string' ? seasonObj.endDate.slice(0, 4) : '';
    const seasonLabel = startDate && endDate ? `${startDate}-${endDate}` : undefined;

    clCache = {
      fetchedAt: now,
      data: {
        season: seasonLabel,
        teams: rawTeams,
      },
    };

    // Seed individual team cache when squad array is included in CL response
    for (const entry of rawTeams) {
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        if (typeof rec.id === 'number' && Array.isArray(rec.squad) && rec.squad.length > 0) {
          teamCache.set(String(rec.id), { data: rec, fetchedAt: now });
        }
      }
    }

    res.json({
      configured: true,
      source: 'football-data',
      cached: false,
      syncedAt: new Date(now).toISOString(),
      season: seasonLabel,
      teams: rawTeams,
    });
  });

  // Fetch detailed squad + crest for a specific validated football-data.org team ID
  app.get('/api/football-data/team/:fdId', async (req: Request, res: Response) => {
    const fdId = String(req.params.fdId ?? '').trim();
    if (!/^\d{1,7}$/.test(fdId)) {
      res.status(400).json({ error: 'Geçersiz takım kimliği.' });
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      res.json({ configured: false, source: 'local', team: null });
      return;
    }

    const now = Date.now();
    const cached = teamCache.get(fdId);
    if (cached && now - cached.fetchedAt < TEAM_CACHE_TTL_MS) {
      res.json({
        configured: true,
        source: 'football-data',
        cached: true,
        team: cached.data,
      });
      return;
    }

    const upstream = await fetchFootballDataJson(`/teams/${fdId}`, apiKey);
    if (!upstream.ok || !upstream.data) {
      res.json({
        configured: true,
        source: cached ? 'football-data' : 'local',
        team: cached?.data ?? null,
        warning:
          upstream.status === 429
            ? 'İstek sınırı aşıldı, önbellekteki kadro kullanılıyor.'
            : 'Takım detayı alınamadı.',
      });
      return;
    }

    teamCache.set(fdId, { data: upstream.data, fetchedAt: now });
    res.json({
      configured: true,
      source: 'football-data',
      cached: false,
      team: upstream.data,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
