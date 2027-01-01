// Measurements that the page quotes. Source: README.md and docs/performance/ in the product repository.

export const STACKS = ["Node + Electron", "Node + hexu", "Native + hexu"] as const;

export const MEASURED = { paseo: "v0.23.0", hexu: "v0.23.0-tp-6" };

export type Metric = { title: string; unit: "ms" | "MB"; startup: boolean; values: [number, number, number] };

/** Medians of three alternating rounds on a 4-core Linux VM, in the order of STACKS. */
export const METRICS: Metric[] = [
  { title: "UI ready and connected", unit: "ms", startup: true, values: [1512.8, 137.9, 133.3] },
  { title: "Cold start including the daemon", unit: "ms", startup: true, values: [3717.6, 2244.3, 765.1] },
  { title: "Combined memory (PSS)", unit: "MB", startup: false, values: [721.2, 468.3, 299.5] },
];

/** Median ms from launch to first frame on a Linux desktop with the files in memory. */
export const FIRST_FRAME = 23.9;

/** Average duration of an eye blink in ms, from https://bionumbers.hms.harvard.edu/bionumber.aspx?id=100706 */
export const BLINK = [100, 400] as const;
