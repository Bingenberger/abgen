export interface ServerStatus {
  status: 'ok' | 'degraded';
  version: string;
  database: 'ok' | 'nicht erreichbar';
}

/** Fragt den Zustand des Servers ab; `null`, wenn er nicht erreichbar ist. */
export async function fetchServerStatus(signal?: AbortSignal): Promise<ServerStatus | null> {
  try {
    const response = await fetch('/api/health', signal ? { signal } : {});
    if (!response.ok) return null;
    return (await response.json()) as ServerStatus;
  } catch {
    return null;
  }
}
