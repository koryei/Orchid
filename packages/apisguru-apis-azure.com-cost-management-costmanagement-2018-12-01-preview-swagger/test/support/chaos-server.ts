/**
 * Stateful chaos mock HTTP server for the Cost Management SDK test suites.
 *
 * Every request consumes the next step of a script, so a single server can
 * model a flapping upstream (429 then 503 then 200), a hanging socket, a
 * truncated body or an empty 204. It also serves `/oauth/token`, handing out a
 * new bearer token per call so single-flight refresh can be observed.
 */

/** One scripted response. */
export type Step =
  | {
      readonly kind: "json";
      readonly status: number;
      readonly body: unknown;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "raw"; readonly status: number; readonly text: string }
  | { readonly kind: "empty"; readonly status: number }
  | { readonly kind: "hang"; readonly ms: number };

/** One request observed by the mock. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly body: string | null;
}

/** Handle on the running mock. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  readonly tokenRequests: readonly string[];
  /** Replace the remaining response script. */
  script(steps: readonly Step[]): void;
  /** Queue one more response after the current script. */
  push(step: Step): void;
  stop(): void;
}

/** Start the chaos mock on an ephemeral localhost port. */
export function startChaosServer(): ChaosServer {
  let script: Step[] = [];
  const requests: RecordedRequest[] = [];
  const tokens: string[] = [];

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/oauth/token") {
        await Bun.sleep(5);
        const token = `chaos-token-${tokens.length + 1}`;
        tokens.push(token);
        return Response.json({ accessToken: token, expiresAt: Date.now() + 600_000 });
      }
      const body = request.method === "POST" ? await request.text() : null;
      requests.push({
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("authorization"),
        body,
      });
      const step: Step = script.shift() ?? { kind: "json", status: 200, body: { value: [] } };
      if (step.kind === "hang") {
        await Bun.sleep(step.ms);
        return Response.json({ value: [] });
      }
      if (step.kind === "empty") {
        return new Response(null, { status: step.status });
      }
      if (step.kind === "raw") {
        return new Response(step.text, {
          status: step.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(step.body), {
        status: step.status,
        headers: { "Content-Type": "application/json", ...(step.headers ?? {}) },
      });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    tokenRequests: tokens,
    script: (steps) => {
      script = [...steps];
    },
    push: (step) => {
      script.push(step);
    },
    stop: () => {
      server.stop(true);
    },
  };
}
