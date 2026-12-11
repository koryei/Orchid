/**
 * Stateful chaos mock HTTP server for the Blogger SDK test suite.
 *
 * Each incoming request consumes the next scripted step, so a single call can
 * observe a 429, then a 503, then a healthy response. Steps beyond the end of
 * the script repeat the final step forever.
 */
export interface ChaosRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Record<string, string>;
}

export type ChaosStep =
  | {
      readonly kind: "json";
      readonly body: unknown;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "raw";
      readonly status: number;
      readonly body: string;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "empty";
      readonly status: number;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "hang"; readonly delayMs?: number };

export interface ChaosServer {
  readonly url: string;
  readonly requests: ChaosRequest[];
  stop(): Promise<void>;
}

export function startChaosServer(steps: readonly ChaosStep[]): ChaosServer {
  const requests: ChaosRequest[] = [];
  let served = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: Object.fromEntries(request.headers),
      });
      const step = steps[Math.min(served, steps.length - 1)];
      served += 1;
      if (!step) {
        return new Response("", { status: 200 });
      }
      switch (step.kind) {
        case "json":
          return new Response(JSON.stringify(step.body), {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/json", ...step.headers },
          });
        case "raw":
          return new Response(step.body, { status: step.status, headers: step.headers });
        case "empty":
          return new Response("", { status: step.status, headers: step.headers });
        case "hang": {
          await Bun.sleep(step.delayMs ?? 2000);
          return new Response("late", { status: 200 });
        }
        default:
          return new Response("", { status: 200 });
      }
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    stop: async (): Promise<void> => {
      await server.stop(true);
    },
  };
}
