import type { ApplicationGateway, FetchLike } from "../src/client";

export interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export interface MockFetch {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

export type Responder = (call: number, request: Recorded) => Response | Promise<Response>;

export const SUB = "72f988bf-86f1-41af-91ab-2d7cd0dddd4";
export const RG = "rg1";
export const GW = "appgw";
export const GATEWAY_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: GW };

export const GATEWAY_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways`;

export const GATEWAY_BODY: ApplicationGateway = {
  id: `${GATEWAY_ROOT}/${GW}`,
  location: "southcentralus",
  name: GW,
  properties: { operationalState: "Running", provisioningState: "Succeeded" },
  tags: { tag1: "value1" },
  type: "Microsoft.Network/applicationGateways",
};

export function mockFetch(responder: Responder): MockFetch {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const target = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: Recorded = {
      url: new URL(target),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(request);
    return responder(calls.length, request);
  };
  return { fetch: fetchImpl, calls };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function sequence(...steps: readonly Responder[]): Responder {
  return (call, request) => {
    const step = steps[Math.min(call, steps.length) - 1];
    return step ? step(call, request) : json({ message: "unexpected call" }, 500);
  };
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export interface MockServer {
  readonly baseUrl: string;
  readonly hits: () => number;
  readonly stop: () => void;
}

export function startServer(handler: (request: Request, hit: number) => Response | Promise<Response>): MockServer {
  let count = 0;
  const server = Bun.serve({
    port: 0,
    fetch: (request) => {
      count += 1;
      return handler(request, count);
    },
  });
  return {
    baseUrl: server.url.origin,
    hits: () => count,
    stop: () => {
      void server.stop(true);
    },
  };
}

export async function elapsed<T>(work: () => Promise<T>): Promise<{ ms: number; result: T }> {
  const started = performance.now();
  const result = await work();
  return { ms: performance.now() - started, result };
}

export async function elapsedError(work: () => Promise<unknown>): Promise<{ ms: number; error: unknown }> {
  const started = performance.now();
  try {
    await work();
  } catch (error) {
    return { ms: performance.now() - started, error };
  }
  return { ms: performance.now() - started, error: new Error("expected the call to reject") };
}
