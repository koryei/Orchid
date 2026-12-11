/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * A scenario is selected by the request path: the last path segment that names
 * a known scenario wins, so both resource endpoints (`/servers/hang`) and list
 * endpoints (`/servers/nocontent/Replicas`) can be scripted. The server keeps
 * per-scenario hit counters, so each scenario replays a state machine
 * (429 with Retry-After, 502/503/504 outages, hangs, malformed JSON, empty 204).
 */

/** Response helper shared by the mock and the suites. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A running chaos mock. */
export interface MockServer {
  readonly baseUrl: string;
  hits(scenario: string): number;
  total(): number;
  stop(): void;
}

const HANG_MS = 2_000;

const SCENARIOS: ReadonlySet<string> = new Set([
  "ratelimit",
  "ratelimitforever",
  "ratelimitnoheader",
  "burst",
  "flaky",
  "always503",
  "hang",
  "malformed",
  "malformederror",
  "nocontent",
  "accepted",
  "emptyok",
  "notfound",
  "unauthorized",
]);

/** Pick the scenario named by the deepest matching path segment. */
export function scenarioOf(pathname: string): string {
  const segments = pathname.toLowerCase().split("/");
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    const segment = segments[index] ?? "";
    if (SCENARIOS.has(segment)) {
      return segment;
    }
  }
  return "ok";
}

/** Start the chaos mock on an ephemeral port. */
export function startMockServer(): MockServer {
  const counts = new Map<string, number>();
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const scenario = scenarioOf(url.pathname);
      const count = (counts.get(scenario) ?? 0) + 1;
      counts.set(scenario, count);
      switch (scenario) {
        case "ratelimit":
          return count === 1
            ? jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
            : jsonResponse({ name: scenario });
        case "ratelimitforever":
          return jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" });
        case "ratelimitnoheader":
          return count === 1 ? jsonResponse({ code: "TooManyRequests" }, 429) : jsonResponse({ name: scenario });
        case "burst":
          return count <= 3
            ? jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
            : jsonResponse({ name: scenario });
        case "flaky":
          if (count === 1) return jsonResponse({ code: "BadGateway" }, 502);
          if (count === 2) return jsonResponse({ code: "ServiceUnavailable" }, 503);
          if (count === 3) return jsonResponse({ code: "GatewayTimeout" }, 504);
          return jsonResponse({ name: scenario });
        case "always503":
          return jsonResponse({ code: "ServiceUnavailable" }, 503);
        case "hang":
          await new Promise((resolve) => setTimeout(resolve, HANG_MS));
          return jsonResponse({ name: scenario });
        case "malformed":
          return new Response("{not-json", { status: 200 });
        case "malformederror":
          return new Response('{"broken":', { status: 500 });
        case "nocontent":
          return new Response(null, { status: 204 });
        case "accepted":
          return new Response(null, { status: 202 });
        case "emptyok":
          return new Response(null, { status: 200 });
        case "notfound":
          return jsonResponse({ code: "NotFound" }, 404);
        case "unauthorized":
          return jsonResponse({ code: "Unauthorized" }, 401);
        default:
          return jsonResponse({ id: `/mock/${scenario}`, name: scenario, location: "westus" });
      }
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits: (scenario) => counts.get(scenario) ?? 0,
    total: () => [...counts.values()].reduce((sum, value) => sum + value, 0),
    stop: () => {
      server.stop(true);
    },
  };
}
