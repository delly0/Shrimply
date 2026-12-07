"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isLocal, type ShrimplyRepository } from "./repository";
import { createLocalRepository } from "./local";

const RepoContext = createContext<ShrimplyRepository | null>(null);

/**
 * Browser-side repository. In demo mode it persists to localStorage, so each
 * visitor has a private sandbox and nothing is shared or stored on a server.
 * To switch to a real backend, provide a different repository here.
 */
export function RepositoryProvider({
  children,
  repository,
}: {
  children: ReactNode;
  repository?: ShrimplyRepository;
}) {
  const [repo] = useState<ShrimplyRepository>(() => {
    if (repository) return repository;
    let storage: Storage | undefined;
    try {
      storage = typeof window !== "undefined" ? window.localStorage : undefined;
    } catch {
      storage = undefined; // blocked storage: run in memory
    }
    const created = createLocalRepository(storage);
    // Load saved data up front (browser only). Pages show server-provided data until
    // their first query resolves, so this cannot cause a hydration mismatch.
    created.reloadFromStorage();
    return created;
  });

  useEffect(() => {
    if (!isLocal(repo)) return; // a shared repository hears about changes from the server
    const onStorage = () => repo.reloadFromStorage(); // another tab changed it
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [repo]);

  return <RepoContext.Provider value={repo}>{children}</RepoContext.Provider>;
}

export function useRepository(): ShrimplyRepository {
  const repo = useContext(RepoContext);
  if (!repo) throw new Error("useRepository must be used inside <RepositoryProvider>");
  return repo;
}

/**
 * Runs a repository query and re-runs it whenever the data changes.
 * `initial` is shown until the first result arrives (e.g. server-rendered data).
 */
export function useRepoQuery<T>(query: (repo: ShrimplyRepository) => Promise<T>, initial?: T) {
  const repo = useRepository();
  const queryRef = useRef(query);
  useEffect(() => {
    queryRef.current = query; // declared before the fetch effect, so it runs first
  });
  const [data, setData] = useState<T | undefined>(initial);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await queryRef.current(repo);
      setData(next);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    }
  }, [repo]);

  useEffect(() => {
    void refresh();
    return repo.subscribe(() => void refresh());
  }, [repo, refresh]);

  return { data, error, loading: data === undefined && !error, refresh };
}
