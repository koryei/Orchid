import { type FetchLike } from "../../src/client";

/** One recorded request hitting the stateful mock. */
export interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
  attempt: number;
}

/** Behaviour of the next mock response. */
export type Behaviour = (recorded: Recorded) => Response | Promise<Response>;

/** Stateful mock HTTP endpoint backed by a real Bun.serve instance. */
export interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  /** Queue a behaviour for the next request; falls back to the default one. */
  push(behaviour: Behaviour): void;
  setDefault(behaviour: Behaviour): void;
  /** Number of requests received so far. */
  count(): number;
  stop(force?: boolean): void;
}

/** Payload used by the mock to answer well-formed requests. */
export const VM_PAYLOAD = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.VMwareCloudSimple/virtualMachines/vm-1",
  location: "westus2",
  name: "vm-1",
  properties: { amountOfRam: 4096, numberOfCores: 2, privateCloudId: "pc-1", provisioningState: "Succeeded" },
  type: "Microsoft.VMwareCloudSimple/virtualMachines",
};

/** Well-formed JSON response. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Start a stateful mock HTTP server whose answers change per request. */
export function startMockServer(defaultBehaviour: Behaviour = () => jsonResponse(VM_PAYLOAD)): MockServer {
  const calls: Recorded[] = [];
  const queue: Behaviour[] = [];
  let fallback: Behaviour = defaultBehaviour;

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const attempt = calls.length + 1;
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const recorded: Recorded = {
        url,
        method: request.method,
        headers: request.headers,
        body: body && body.length > 0 ? body : undefined,
        attempt,
      };
      calls.push(recorded);
      const behaviour = queue.shift() ?? fallback;
      return behaviour(recorded);
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    push: (behaviour) => {
      queue.push(behaviour);
    },
    setDefault: (behaviour) => {
      fallback = behaviour;
    },
    count: () => calls.length,
    stop: (force = false) => {
      server.stop(force);
    },
  };
}

/** A fetch that never resolves until its abort signal fires. */
export const hangingFetch: FetchLike = (input: string | URL | Request, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    void input;
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
