import type { FetchLike } from "../src/client";

export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export interface MockContext {
  readonly url: URL;
  readonly init: RequestInit | undefined;
  readonly index: number;
}

type MockHandler = (ctx: MockContext) => Response | Promise<Response>;

/** Stateful mock HTTP transport that records every request it serves. */
export function statefulFetch(handler: MockHandler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler({ url, init, index: calls.length });
  };
  return { fetch: fetchImpl, calls };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function empty(status: number): Response {
  return new Response(null, { status });
}

export function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
}

export const IPS = "/v3/uptimeCheckIps";
export const SERVICES = "/v3/projects%2Fp1/services";
export const SNOOZES = "/v3/projects%2Fp1/snoozes";
export const GROUPS = "/v3/projects%2Fp1/groups";
export const METRICS = "/v3/projects%2Fp1/metricDescriptors";
export const UPTIME_CONFIGS = "/v3/projects%2Fp1/uptimeCheckConfigs";
export const TIME_SERIES = "/v3/projects%2Fp1/timeSeries";
export const SLO = "/v3/projects%2Fp1/services%2Fs1/serviceLevelObjectives%2Fo1";
