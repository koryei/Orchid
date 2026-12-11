import { type ExpressRouteCircuit, type FetchLike } from "../src/client";

/** One request observed by the mock server. */
export interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Stateful responder: it may inspect the call index and change behaviour per request. */
export type Responder = (
  url: URL,
  init: RequestInit | undefined,
  call: number
) => Response | Promise<Response>;

/** Mock HTTP server + the calls it received. */
export interface MockServer {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
}

/** Build a stateful mock fetch that records every request. */
export function mockServer(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response with an optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response (used for malformed payloads). */
export function raw(text: string, status = 200): Response {
  return new Response(text, { status });
}

/** Empty response (typically 204 No Content). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Fetch that never settles until the request signal aborts. */
export function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal === undefined || signal === null) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

/** Response whose body stream errors halfway through the read. */
export function truncatedStream(): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"value":['));
      controller.error(new Error("connection reset"));
    },
  });
  return new Response(stream, { status: 200 });
}

/** Path parameters shared by circuit-scoped operations. */
export const CIRCUIT_PARAMS = {
  subscriptionId: "sub1",
  resourceGroupName: "rg1",
  circuitName: "circuitName",
};

/** Peering-scoped path parameters. */
export const PEERING_PARAMS = { ...CIRCUIT_PARAMS, peeringName: "AzurePrivatePeering" };

/** A representative ExpressRoute circuit payload. */
export const CIRCUIT: ExpressRouteCircuit = {
  id: "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuitName",
  name: "circuitName",
  type: "Microsoft.Network/expressRouteCircuits",
  location: "westus",
  properties: { provisioningState: "Succeeded", serviceKey: "a1410692" },
};
