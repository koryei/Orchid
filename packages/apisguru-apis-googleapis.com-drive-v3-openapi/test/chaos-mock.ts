import type { FetchLike } from "../src/client";

/** One recorded request the mock server observed. */
export interface MockCall {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly at: number;
}

/** Behaviour of the mock for a single request. */
export type MockReply =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; text: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang"; ms: number }
  | { kind: "network"; message: string };

/** Scripted, stateful HTTP mock: replies change per request and per path. */
export interface ChaosMock {
  readonly fetch: FetchLike;
  readonly calls: MockCall[];
  readonly pathCounts: Map<string, number>;
  script(replies: readonly MockReply[], path?: string): void;
  countFor(path: string): number;
}

/** Build a stateful chaos mock that plays a script per path then falls back to a default. */
export function createChaosMock(defaultReply: MockReply = { kind: "json", status: 200, body: { ok: true } }): ChaosMock {
  const calls: MockCall[] = [];
  const scripts = new Map<string, MockReply[]>();
  const pathCounts = new Map<string, number>();
  const started = Date.now();

  const nextReply = (path: string): MockReply => {
    const queue = scripts.get(path);
    if (queue && queue.length > 0) {
      const reply = queue.shift();
      if (reply) {
        return reply;
      }
    }
    return defaultReply;
  };

  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? "GET";
    const path = url.pathname;
    const seen = (pathCounts.get(path) ?? 0) + 1;
    pathCounts.set(path, seen);
    calls.push({
      method,
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now() - started,
    });

    const reply = nextReply(path);
    if (reply.kind === "network") {
      throw new Error(reply.message);
    }
    if (reply.kind === "hang") {
      const signal = init?.signal;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, reply.ms);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (reply.kind === "empty") {
      return new Response(null, { status: reply.status, headers: reply.headers });
    }
    if (reply.kind === "raw") {
      return new Response(reply.text, { status: reply.status, headers: reply.headers });
    }
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
    });
  };

  return {
    fetch: fetchImpl,
    calls,
    pathCounts,
    script: (replies, path = "/drive/v3/about") => {
      scripts.set(path, [...replies]);
    },
    countFor: (path) => pathCounts.get(path) ?? 0,
  };
}

/** Convenience reply constructors used by the chaos suite. */
export const replies = {
  json: (body: unknown, status = 200, headers?: Record<string, string>): MockReply => ({
    kind: "json",
    status,
    body,
    headers,
  }),
  raw: (text: string, status = 200, headers?: Record<string, string>): MockReply => ({
    kind: "raw",
    status,
    text,
    headers,
  }),
  empty: (status = 204): MockReply => ({ kind: "empty", status }),
  hang: (ms: number): MockReply => ({ kind: "hang", ms }),
  network: (message: string): MockReply => ({ kind: "network", message }),
};
