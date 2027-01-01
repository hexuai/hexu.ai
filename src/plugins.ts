// The plugin directory as of this build, so /plugins/ is never empty while the browser loads the registry.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readRegistry, REGISTRY } from "../assets/plugins.js";

export type Registry = ReturnType<typeof readRegistry>;

/** The copy in the repository, for tests and for builds that cannot reach the registry. */
export const snapshot = (): Registry =>
  readRegistry(JSON.parse(readFileSync(join(import.meta.dir, "plugins-snapshot.json"), "utf8")));

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export async function latestRegistry(get: Fetch = fetch): Promise<Registry> {
  try {
    const response = await get(`${REGISTRY}/index.json`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`answered ${response.status}`);
    return readRegistry(await response.json());
  } catch (error) {
    console.warn(`Plugin registry not read, using the snapshot: ${error}`);
    return snapshot();
  }
}
