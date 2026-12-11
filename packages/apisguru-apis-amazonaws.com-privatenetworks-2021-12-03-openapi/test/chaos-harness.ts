/**
 * Scripted, stateful mock HTTP server shared by the chaos test suites.
 *
 * Each request pops the next scripted reply, so one server can play a 429 with
 * Retry-After, then a 502, then a hang, then a malformed body, then a healthy
 * 200. Every request is recorded so tests can assert on retries, query strings,
 * bodies and percent-encoded paths.
 */
import { PrivateNetworksClient } from "../src/client";

export interface ScriptedReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  raw?: string;
  hang?: boolean;
  delayMs?: number;
}

export interface ScriptedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string;
  headers: Headers;
}

export interface StoppableServer {
  stop: (closeActiveConnections?: boolean) => void;
}

export interface ChaosHarness {
  readonly requests: ScriptedRequest[];
  start(): void;
  stop(): void;
  enqueue(...replies: ScriptedReply[]): void;
  reset(): void;
  baseUrl(): string;
  client(options?: { timeoutMs?: number; maxRetries?: number }): PrivateNetworksClient;
}

const HANG_MS = 1_500;

export const NETWORK_ARN = "arn:aws:private-networks:us-east-1:123456789012:network/8a1b2c3d";
export const ORDER_ARN = "arn:aws:private-networks:us-east-1:123456789012:order/9c8d7e6f";

export async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
}

function render(reply: ScriptedReply): Response {
  if (reply.raw !== undefined) {
    return new Response(reply.raw, {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
    });
  }
  const body = reply.body === undefined ? null : JSON.stringify(reply.body);
  return new Response(body, {
    status: reply.status ?? 200,
    headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
  });
}

export function createHarness(): ChaosHarness {
  const requests: ScriptedRequest[] = [];
  const script: ScriptedReply[] = [];
  let serverUrl = "";
  let server: StoppableServer | null = null;

  return {
    requests,
    start(): void {
      const started = Bun.serve({
        port: 0,
        fetch: async (request: Request): Promise<Response> => {
          const url = new URL(request.url);
          requests.push({
            method: request.method,
            path: url.pathname,
            query: Object.fromEntries(url.searchParams),
            body: await request.text(),
            headers: request.headers,
          });
          const next = script.shift();
          if (next === undefined) {
            return new Response(JSON.stringify({ ok: true }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
          if (next.hang === true) {
            await new Promise((resolve) => setTimeout(resolve, HANG_MS));
            return new Response(null, { status: 204 });
          }
          if (next.delayMs !== undefined) {
            await new Promise((resolve) => setTimeout(resolve, next.delayMs));
          }
          return render(next);
        },
      });
      server = started;
      serverUrl = `http://localhost:${started.port ?? 0}`;
    },
    stop(): void {
      server?.stop(true);
      server = null;
    },
    enqueue(...replies: ScriptedReply[]): void {
      script.push(...replies);
    },
    reset(): void {
      requests.length = 0;
      script.length = 0;
    },
    baseUrl(): string {
      return serverUrl;
    },
    client(options: { timeoutMs?: number; maxRetries?: number } = {}): PrivateNetworksClient {
      return new PrivateNetworksClient({
        baseUrl: serverUrl,
        timeoutMs: options.timeoutMs ?? 2_000,
        maxRetries: options.maxRetries ?? 2,
      });
    },
  };
}
