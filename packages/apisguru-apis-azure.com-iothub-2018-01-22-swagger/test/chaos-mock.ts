/**
 * Stateful chaos mock HTTP server for the IoT Hub SDK.
 *
 * A real Bun.serve instance (not a stubbed fetch) whose behaviour changes per
 * request: scripted failures are consumed in order, then the hub registry
 * answers normally. It models 429 throttling with Retry-After, 502/503/504
 * transient outages, hung sockets for timeout tests, malformed JSON bodies,
 * empty 204 responses, a token endpoint with an OAuth refresh mutex, and a
 * counting registry so tests can assert the exact number of HTTP attempts.
 */

export type FaultKind =
  | "throttle"
  | "bad-gateway"
  | "unavailable"
  | "gateway-timeout"
  | "hang"
  | "malformed"
  | "empty"
  | "unauthorized"
  | "server-error";

export interface Fault {
  kind: FaultKind;
  /** Retry-After seconds for throttles, milliseconds for hangs. */
  retryAfter?: number;
}

export interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  body: string;
}

export interface ChaosMock {
  baseUrl: string;
  requests: RecordedRequest[];
  tokensIssued: number;
  maxConcurrentTokenRequests: number;
  /** Queues faults consumed in FIFO order by the next non-token requests. */
  script(...faults: Fault[]): void;
  /** Drains queued faults. */
  reset(): void;
  stop(): Promise<void>;
}

const HUB_PATH = /^\/subscriptions\/[^/]+\/resourceGroups\/[^/]+\/providers\/Microsoft\.Devices\/IotHubs\/([^/]+)$/;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function startChaosMock(options: { tokenDelayMs?: number } = {}): ChaosMock {
  const queue: Fault[] = [];
  const requests: RecordedRequest[] = [];
  let tokensIssued = 0;
  let activeTokenRequests = 0;
  let maxConcurrentTokenRequests = 0;
  const tokenDelayMs = options.tokenDelayMs ?? 15;

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });

      if (url.pathname === "/oauth/token") {
        activeTokenRequests++;
        maxConcurrentTokenRequests = Math.max(maxConcurrentTokenRequests, activeTokenRequests);
        await sleep(tokenDelayMs);
        activeTokenRequests--;
        tokensIssued++;
        return Response.json({ access_token: `token-${tokensIssued}`, expires_in: 3600 });
      }

      const fault = queue.shift();
      if (fault) {
        switch (fault.kind) {
          case "throttle":
            return new Response(JSON.stringify({ error: { code: "429", message: "Too many requests" } }), {
              status: 429,
              headers: { "Retry-After": String(fault.retryAfter ?? 0) },
            });
          case "bad-gateway":
            return new Response("bad gateway", { status: 502 });
          case "unavailable":
            return new Response("service unavailable", { status: 503 });
          case "gateway-timeout":
            return new Response("gateway timeout", { status: 504 });
          case "hang":
            await sleep(fault.retryAfter ?? 5_000);
            return new Response("{}", { status: 200 });
          case "malformed":
            return new Response("{not json", {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          case "empty":
            return new Response(null, { status: 204 });
          case "unauthorized":
            return new Response(JSON.stringify({ error: { code: "401" } }), { status: 401 });
          case "server-error":
            return new Response("boom", { status: 500 });
        }
      }

      const match = HUB_PATH.exec(url.pathname);
      if (match && request.method === "GET") {
        return Response.json({
          id: url.pathname,
          name: match[1],
          location: "centraluseuap",
          sku: { name: "S1", tier: "Standard", capacity: 1 },
        });
      }
      if (match && request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (match && request.method === "PUT") {
        return Response.json(JSON.parse(body || "{}"), { status: 201 });
      }
      if (url.pathname === "/providers/Microsoft.Devices/operations") {
        return Response.json({ value: [{ name: "Microsoft.Devices/operations/read" }] });
      }
      return Response.json({ value: [], nextLink: undefined });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    get tokensIssued(): number {
      return tokensIssued;
    },
    get maxConcurrentTokenRequests(): number {
      return maxConcurrentTokenRequests;
    },
    script(...faults: Fault[]): void {
      queue.push(...faults);
    },
    reset(): void {
      queue.length = 0;
    },
    async stop(): Promise<void> {
      await server.stop(true);
    },
  };
}
