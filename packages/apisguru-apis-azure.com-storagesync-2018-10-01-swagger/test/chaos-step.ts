/** Scripted chaos steps shared by the chaos harness and its test suites. */

/** One scripted response produced by the chaos transport. */
export type ChaosStep =
  | { kind: "json"; status?: number; body: unknown; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "malformed"; body: string; status?: number; headers?: Record<string, string> }
  | { kind: "hang" }
  | { kind: "network-error"; message: string };

/** One scripted server response plus an optional delay before it is served. */
export interface ChaosServerStep {
  readonly step: ChaosStep;
  readonly delayMs?: number;
}
