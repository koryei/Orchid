/**
 * Stateful chaos mock HTTP server shared by the chaos test suites.
 *
 * Every route is a function of the per-path request index, so one route can
 * answer 429, then 503, then 200 without any test-local bookkeeping.
 */
import { OrchidClient, type VirtualNetworkGateway } from "../src/client";

/** One recorded inbound request. */
export interface Hit {
  readonly path: string;
  readonly method: string;
  readonly authorization: string | null;
  readonly search: string;
  readonly at: number;
}

/** Route handler; `index` is the 1-based count of requests for that path. */
export type RouteHandler = (request: Request, index: number) => Response | Promise<Response>;

/** Client knobs a chaos test may override. */
export interface ClientOverrides {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  accessToken?: string;
  apiVersion?: string;
}

let server: ReturnType<typeof Bun.serve> | null = null;
const routes = new Map<string, RouteHandler>();
const hits: Hit[] = [];

function ensureServer(): ReturnType<typeof Bun.serve> {
  if (server === null) {
    server = Bun.serve({
      port: 0,
      fetch(request: Request): Response | Promise<Response> {
        const url = new URL(request.url);
        hits.push({
          path: url.pathname,
          method: request.method,
          authorization: request.headers.get("authorization"),
          search: url.search,
          at: Date.now(),
        });
        const handler = routes.get(url.pathname);
        if (handler === undefined) {
          return new Response(JSON.stringify({ message: `no route for ${url.pathname}` }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          });
        }
        const index = hits.filter((candidate) => candidate.path === url.pathname).length;
        return handler(request, index);
      },
    });
  }
  return server;
}

/** Origin of the mock server, e.g. `http://localhost:41234/`. */
export function baseUrl(): string {
  return ensureServer().url.toString();
}

/** Registers (or replaces) the handler of one path. */
export function route(path: string, handler: RouteHandler): void {
  ensureServer();
  routes.set(path, handler);
}

/** Clears every route and every recorded hit. */
export function resetChaos(): void {
  routes.clear();
  hits.length = 0;
}

/** Hits recorded for one path, in arrival order. */
export function hitsFor(path: string): Hit[] {
  return hits.filter((hit) => hit.path === path);
}

/** Number of requests that reached one path. */
export function hitCount(path: string): number {
  return hitsFor(path).length;
}

/** Every recorded hit, in arrival order. */
export function allHits(): readonly Hit[] {
  return hits;
}

/** Stops the mock server; called from `afterAll`. */
export function stopServer(): void {
  if (server !== null) {
    server.stop(true);
    server = null;
  }
}

/** JSON response helper. */
export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Promise that settles after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Scope shared by most operations. */
export const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg" };

/** Gateway parameters. */
export const GATEWAY_PARAMS = { ...SCOPE, virtualNetworkGatewayName: "vpngw" };

/** Connection parameters. */
export const CONNECTION_PARAMS = { ...SCOPE, virtualNetworkGatewayConnectionName: "connS2S" };

/** Path of the single gateway route. */
export const GATEWAY_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworkGateways/vpngw";

/** Path of the connections collection. */
export const CONNECTIONS_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/connections";

/** Path of a single connection route. */
export const CONNECTION_PATH = `${CONNECTIONS_PATH}/connS2S`;

/** Canned gateway resource. */
export const GATEWAY: VirtualNetworkGateway = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworkGateways/vpngw",
  name: "vpngw",
  type: "Microsoft.Network/virtualNetworkGateways",
  location: "centralus",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased" },
};

/** Client pointed at the mock server with chaos-friendly defaults. */
export function makeClient(overrides: ClientOverrides = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: baseUrl(),
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}
