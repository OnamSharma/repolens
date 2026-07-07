import { RepoLensError } from "@repolens/shared";

/** POST JSON and parse a JSON response, with a helpful error on failure. */
export async function postJson<T>(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    throw new RepoLensError("LLM_NETWORK", `Request to ${url} failed: ${String(err)}`);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new RepoLensError(
      "LLM_HTTP",
      `${url} returned ${res.status} ${res.statusText}: ${text.slice(0, 300)}`,
    );
  }
  return (await res.json()) as T;
}

/** GET that resolves to `true` only on a 2xx response; never throws. */
export async function ping(url: string, headers: Record<string, string> = {}): Promise<boolean> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}
