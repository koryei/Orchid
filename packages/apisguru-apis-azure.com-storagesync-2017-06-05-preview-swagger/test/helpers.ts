import type { FetchLike } from "../src/client";

export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

export type Responder = (
  url: URL,
  init: RequestInit | undefined,
  call: number
) => Response | Promise<Response>;

export function mockFetch(responder: Responder): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export interface Step {
  readonly status?: number;
  readonly body?: unknown;
  readonly text?: string;
  readonly headers?: Record<string, string>;
  readonly hang?: boolean;
}

/** A stateful mock: each request consumes the next scripted step (the last one repeats). */
export function scriptedFetch(steps: readonly Step[]): { fetch: FetchLike; calls: Recorded[] } {
  let index = 0;
  return mockFetch(async (_url, init) => {
    const step = steps[Math.min(index, steps.length - 1)] ?? {};
    index += 1;
    if (step.hang === true) {
      return await new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal ?? null;
        if (signal === null) return;
        const fail = (): void => reject(signal.reason ?? new Error("aborted"));
        if (signal.aborted) fail();
        else signal.addEventListener("abort", fail, { once: true });
      });
    }
    const status = step.status ?? 200;
    const headers = step.headers ?? {};
    if (step.text !== undefined) return new Response(step.text, { status, headers });
    if (step.body === undefined) return new Response(null, { status, headers });
    return json(step.body, status, headers);
  });
}

/** Records the delays the client asks for instead of really sleeping. */
export function recordSleep(): { sleep: (ms: number) => Promise<void>; delays: number[] } {
  const delays: number[] = [];
  return {
    delays,
    sleep: async (ms: number) => {
      delays.push(ms);
    },
  };
}

export const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
export const RESOURCE_GROUP = "SampleResourceGroup_1";
export const SERVICE_NAME = "SampleStorageSyncService_1";
export const SYNC_GROUP = "SampleSyncGroup_1";
export const CLOUD_ENDPOINT = "SampleCloudEndpoint_1";
export const SERVER_ENDPOINT = "SampleServerEndpoint_1";
export const SERVER_ID = "080d4133-bdb5-40a0-96a0-71a6057bfe9a";
export const WORKFLOW_ID = "828219ea-083e-48b5-89ea-8fd9991b2e75";
