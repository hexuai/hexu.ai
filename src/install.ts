// Copies the install script of the product repository, which the page serves as https://hexu.ai/install.sh.
import { REPO } from "./guides.ts";

const SOURCE = `https://raw.githubusercontent.com/${REPO}/main/install.sh`;

/** The install script on `main`. Anything else stops the build, because people pipe this file into a shell. */
export async function installScript(get: (url: string, init: RequestInit) => Promise<Response> = fetch): Promise<string> {
  const response = await get(SOURCE, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${SOURCE}`);
  const script = await response.text();
  if (!script.startsWith("#!/bin/sh\n")) throw new Error(`${SOURCE} is not a shell script`);
  return script;
}
