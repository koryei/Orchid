/**
 * Stateful chaos mock HTTP server used by the chaos suites.
 *
 * Every request is recorded and answered by a scripted handler, so a test can
 * model rate limits, transient outages, hangs and malformed payloads whose
 * behaviour changes from one request to the next.
 */
import { ManagementServiceClient, type ManagementServiceClientConfig } from "../src/client";

/** One request observed by the mock server. */
export interface ChaosRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** A scripted answer: a real response, or a request that never completes. */
export type ChaosReply = Response | "hang";

/** Decides the answer for the n-th request (0-based). */
export type ChaosHandler = (request: ChaosRequest, index: number) => ChaosReply | Promise<ChaosReply>;

/** Handle on a running chaos server. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly calls: ChaosRequest[];
  stop(): void;
}

const NEVER_SETTLES = new Promise<Response>(() => {});

/** Starts a local server whose answers are driven entirely by `handler`. */
export async function startChaosServer(handler: ChaosHandler): Promise<ChaosServer> {
  const calls: ChaosRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const recorded: ChaosRequest = {
        method: request.method,
        path: url.pathname,
        query: url.search,
        headers: request.headers,
        body: hasBody ? await request.text() : undefined,
      };
      calls.push(recorded);
      const reply = await handler(recorded, calls.length - 1);
      if (reply === "hang") {
        return NEVER_SETTLES;
      }
      return reply;
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}/v3`,
    calls,
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response helper (error pages, rate-limit notices). */
export function textResponse(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

/** Client pointed at the chaos server with fast, deterministic backoff. */
export function chaosClient(
  server: ChaosServer,
  config: ManagementServiceClientConfig = {}
): ManagementServiceClient {
  return new ManagementServiceClient({
    baseUrl: server.baseUrl,
    maxRetryDelayMs: 2,
    ...config,
  });
}

/** A fetch implementation that answers from a fixed script, without sockets. */
export function scriptedFetch(script: (index: number) => Response | Promise<Response>): typeof globalThis.fetch {
  let index = 0;
  const impl = async (): Promise<Response> => {
    const reply = await script(index);
    index += 1;
    return reply;
  };
  return impl as unknown as typeof globalThis.fetch;
}
