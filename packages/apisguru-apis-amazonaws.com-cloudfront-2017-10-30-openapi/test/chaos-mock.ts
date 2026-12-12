/**
 * Stateful chaos mock server for the CloudFront SDK tests.
 *
 * A real `Bun.serve` HTTP server whose per-request behaviour is supplied by the
 * test. Handlers may return a `Response`, a promise of one (to simulate a hang),
 * or `undefined` for the default `200 <Ok/>` reply. Every received request is
 * recorded so tests can assert on methods, headers, query strings and bodies.
 */

export interface MockRequest {
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string;
}

export type MockHandler = (request: MockRequest, index: number) => Response | Promise<Response> | undefined;

export interface ChaosServer {
  readonly url: string;
  readonly requests: MockRequest[];
  setHandler(handler: MockHandler): void;
  requestCount(): number;
  lastRequest(): MockRequest;
  stop(): Promise<void>;
}

/** A promise that never settles, used to simulate a server that hangs. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never resolves; the client timeout or abort must end the wait.
  });
}

/** Starts the mock server on an ephemeral port. */
export function startChaosServer(initial?: MockHandler): ChaosServer {
  const requests: MockRequest[] = [];
  let handler: MockHandler = initial ?? (() => undefined);

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (incoming: Request): Promise<Response> => {
      const url = new URL(incoming.url);
      const body = await incoming.text();
      const recorded: MockRequest = {
        method: incoming.method,
        path: url.pathname,
        url: incoming.url,
        headers: new Headers(incoming.headers),
        body,
      };
      requests.push(recorded);
      const response = await handler(recorded, requests.length - 1);
      if (response === undefined) {
        return new Response("<Ok/>", { status: 200, headers: { "Content-Type": "text/xml" } });
      }
      return response;
    },
  });

  const port = server.port;
  if (port === undefined) {
    throw new Error("mock server did not bind a port");
  }

  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    setHandler(next: MockHandler): void {
      handler = next;
    },
    requestCount(): number {
      return requests.length;
    },
    lastRequest(): MockRequest {
      const last = requests[requests.length - 1];
      if (last === undefined) {
        throw new Error("no request recorded");
      }
      return last;
    },
    async stop(): Promise<void> {
      await server.stop(true);
    },
  };
}

/** Small helper: await a short delay. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
