/** The bit of `fetch` the price sources use, so tests can pass a fake. */
export type Fetch = (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

export const realFetch: Fetch = (url) =>
  fetch(url, { headers: { 'User-Agent': 'Masrofy price sync', Accept: 'text/html,application/json' }, signal: AbortSignal.timeout(20_000) });

export async function getText(fetcher: Fetch, url: string) {
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}
