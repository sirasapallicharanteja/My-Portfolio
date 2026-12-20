import { useCallback, useEffect, useRef, useState } from 'react';
import type { GithubPortfolioResponse } from '../types/github';
import { fetchGithubPortfolioDirect } from '../utils/githubClientFallback';

const STORAGE_CACHE_KEY = 'charan-portfolio-github-cache-v1';
const CLIENT_POLL_INTERVAL_MS = 30 * 1000; // 30 seconds (server uses micro-cache + zero-cost GitHub ETag checks)

function readLocalCache(): GithubPortfolioResponse | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GithubPortfolioResponse;
    if (!parsed || !Array.isArray(parsed.repositories) || !Array.isArray(parsed.skills)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(payload: GithubPortfolioResponse): void {
  try {
    window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface GithubSyncState {
  data: GithubPortfolioResponse | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useGithubPortfolio(): GithubSyncState {
  const [data, setData] = useState<GithubPortfolioResponse | null>(() => {
    if (typeof window === 'undefined') return null;
    return readLocalCache();
  });
  const [loading, setLoading] = useState<boolean>(() => data === null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);

  const fetchPortfolio = useCallback(async (forceRefresh = false) => {
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    if (forceRefresh) setRefreshing(true);

    try {
      const ts = Date.now();
      const endpoint = forceRefresh
        ? `/api/github/portfolio?refresh=1&_=${ts}`
        : `/api/github/portfolio?_=${ts}`;

      let backendPayload: GithubPortfolioResponse | null = null;
      let backendError: string | null = null;

      try {
        const res = await fetch(endpoint, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            Accept: 'application/json',
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
          },
          signal: controller.signal,
        });

        if (res.ok) {
          backendPayload = (await res.json()) as GithubPortfolioResponse;
        } else {
          backendError = `Sync endpoint returned ${res.status}.`;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        backendError = err instanceof Error ? err.message : 'Unable to reach GitHub sync service.';
      }

      if (
        !backendPayload ||
        (backendPayload.source === 'stale-cache' && backendPayload.rateLimitRemaining === 0)
      ) {
        try {
          const directPayload = await fetchGithubPortfolioDirect(controller.signal);
          setData(directPayload);
          setError(null);
          writeLocalCache(directPayload);
          return;
        } catch (directErr) {
          if ((directErr as Error)?.name === 'AbortError') return;
          if (backendPayload) {
            setData(backendPayload);
            setError(backendPayload.warning ?? null);
            writeLocalCache(backendPayload);
            return;
          }
          throw directErr instanceof Error
            ? directErr
            : new Error(backendError || 'Unable to sync with GitHub right now.');
        }
      }

      setData(backendPayload);
      setError(backendPayload.warning ?? null);
      writeLocalCache(backendPayload);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const message =
        err instanceof Error ? err.message : 'Unable to reach GitHub sync service.';
      setError(message);
    } finally {
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPortfolio(false);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchPortfolio(false);
      }
    }, CLIENT_POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchPortfolio(false);
      }
    };
    const onWindowFocus = () => {
      fetchPortfolio(false);
    };
    const onOnline = () => {
      fetchPortfolio(true);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('online', onOnline);

    return () => {
      activeControllerRef.current?.abort();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('online', onOnline);
    };
  }, [fetchPortfolio]);

  const refresh = useCallback(async () => {
    await fetchPortfolio(true);
  }, [fetchPortfolio]);

  return { data, loading, refreshing, error, refresh };
}
