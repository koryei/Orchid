import { OrchidClient, type ClientOptions } from "../src/client";

/** One scripted reply of the stateful chaos mock. */
export interface Reply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  /** Never answer: lets the client's AbortController timeout or the caller abort fire. */
  hang?: boolean;
}

/** One request observed by the mock, in arrival order. */
export interface RecordedRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

/** Stateful plan: receives the 1-based call number and the recorded request. */
export type Plan = (call: number, request: RecordedRequest) => Reply | Promise<Reply>;

/** A running local mock server. */
export interface MockServer {
  baseUrl: string;
  requests: RecordedRequest[];
  close: () => void;
}

/** The subscription id used by every test. */
export const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
/** The resource group used by every test. */
export const RESOURCE_GROUP = "rgName";
/** The peering name used by every test. */
export const PEERING_NAME = "peeringName";
/** The peer ASN name used by every test. */
export const PEER_ASN_NAME = "peerAsnName";

const active: MockServer[] = [];

/** Start a real local HTTP server whose behaviour can change per request. */
export async function startMock(plan: Plan): Promise<MockServer> {
  const requests: RecordedRequest[] = [];
  let counter = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      counter += 1;
      const recorded: RecordedRequest = {
        method: request.method,
        url: request.url,
        headers: Object.fromEntries(request.headers.entries()),
        body: await request.text(),
      };
      requests.push(recorded);
      const reply = await plan(counter, recorded);
      if (reply.hang) {
        return new Promise<Response>(() => {});
      }
      return new Response(reply.body ?? null, {
        status: reply.status ?? 200,
        headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
      });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    close: () => {
      void server.stop(true);
    },
  };
}

/** Start a mock and register it for cleanup by {@link closeAll}. */
export async function mock(plan: Plan): Promise<MockServer> {
  const server = await startMock(plan);
  active.push(server);
  return server;
}

/** Stop every mock started through {@link mock}. */
export function closeAll(): void {
  while (active.length > 0) {
    active.pop()?.close();
  }
}

/** Build a JSON reply. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Reply {
  return { status, body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } };
}

/** Build an SDK client pointed at a mock server with fast retry timings. */
export function clientFor(server: MockServer, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    subscriptionId: SUBSCRIPTION,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 5_000,
    ...options,
  });
}

/** Poll a predicate until it holds (used to avoid abort races). */
export async function waitFor(predicate: () => boolean, timeoutMs = 2_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) {
      throw new Error("waitFor timed out");
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
