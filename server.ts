import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  getGithubPortfolioData,
  getGithubReadme,
  invalidateGithubCache,
  startGithubPeriodicSync,
  verifyGithubWebhookSignature,
} from './server/githubSync.js';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSafeHttpUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    express.json({
      limit: '128kb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = Buffer.from(buf);
      },
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.get('/api/github/portfolio', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    try {
      const payload = await getGithubPortfolioData({ forceRefresh });
      res.json(payload);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to fetch GitHub portfolio data.';
      const status = message.toLowerCase().includes('rate limit') ? 429 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/github/readme/:repo', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Surrogate-Control', 'no-store');
    const rawRepo = req.params.repo;
    if (typeof rawRepo !== 'string' || !/^[A-Za-z0-9._-]{1,100}$/.test(rawRepo)) {
      res.status(400).json({ error: 'Invalid repository name.' });
      return;
    }

    try {
      const readme = await getGithubReadme(rawRepo);
      res.json(readme);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load README for this repository.';
      const lower = message.toLowerCase();
      const status = lower.includes('not found')
        ? 404
        : lower.includes('rate limit')
        ? 429
        : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/github/webhook', (req: RawBodyRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!process.env.GITHUB_WEBHOOK_SECRET?.trim()) {
      res.status(503).json({
        error: 'GITHUB_WEBHOOK_SECRET is not configured on the server.',
      });
      return;
    }

    const signature = req.get('X-Hub-Signature-256');
    if (!verifyGithubWebhookSignature(req.rawBody, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const event = req.get('X-GitHub-Event') || 'unknown';
    if (event === 'ping') {
      res.json({ ok: true, event: 'ping' });
      return;
    }

    invalidateGithubCache();
    getGithubPortfolioData({ forceRefresh: true, bypassCooldown: true }).catch((err) => {
      console.warn('Webhook-triggered GitHub sync failed:', err instanceof Error ? err.message : err);
    });

    res.status(202).json({ ok: true, event, status: 'sync-queued' });
  });

  app.post('/api/research/search', async (req: Request, res: Response) => {
    try {
      const rawQuery = req.body?.query;
      if (typeof rawQuery !== 'string') {
        res.status(400).json({ error: 'Query must be a non-empty string.' });
        return;
      }

      const query = rawQuery.trim();
      if (query.length < 2 || query.length > 500) {
        res.status(400).json({ error: 'Query must be between 2 and 500 characters.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: query,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction:
            'You are a concise technical research assistant inside Charan Teja’s AI & ML engineering portfolio. Answer clearly in 2-4 crisp paragraphs or bullet points grounded in current web search findings. Keep formatting clean plain prose or simple bullets.',
        },
      });

      const answer = (response.text ?? '').trim();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUrls = new Set<string>();
      const sources: Array<{ title: string; url: string }> = [];

      for (const chunk of chunks) {
        const uri = chunk.web?.uri;
        const title = chunk.web?.title?.trim() || uri || 'Web Source';
        if (isSafeHttpUrl(uri) && !seenUrls.has(uri)) {
          seenUrls.add(uri);
          sources.push({ title, url: uri });
        }
      }

      res.json({ answer, sources });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to run search-grounded query.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    startGithubPeriodicSync();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
