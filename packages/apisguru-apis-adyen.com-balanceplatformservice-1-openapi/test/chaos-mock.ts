/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * Every response is scripted: the server pops the next scripted entry for each
 * incoming request, so a single test can model a real outage sequence
 * (429 -> 503 -> 200) or a hanging request that only an AbortController can end.
 */
export interface ScriptedResponse {
  status: number;
  headers?: Record<string, string>;
  body?: string;
  delayMs?: number;
  hang?: boolean;
}

export interface ChaosServer {
  /** Base URL of the mock server, without a trailing slash. */
  readonly url: string;
  /** `METHOD /path` of every request received so far. */
  readonly hits: string[];
  /** Number of requests received by the OAuth token endpoint. */
  tokenHits(): number;
  /** Queues responses for the resource endpoints. */
  script(responses: ScriptedResponse[]): void;
  /** Queues responses for the `/token` endpoint. */
  scriptToken(responses: ScriptedResponse[]): void;
  /** Clears the recorded hits and both scripts. */
  reset(): void;
  stop(): void;
}

/** A JSON response helper for scripts. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>
): ScriptedResponse {
  return {
    status,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  };
}

/** A raw text response helper for scripts. */
export function textResponse(
  body: string,
  status: number,
  headers?: Record<string, string>
): ScriptedResponse {
  return { status, headers, body };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const NULL_BODY_STATUS = new Set([204, 205, 304]);

function toResponse(scripted: ScriptedResponse): Response {
  const hasBody = !NULL_BODY_STATUS.has(scripted.status);
  return new Response(hasBody ? (scripted.body ?? "") : null, {
    status: scripted.status,
    headers: scripted.headers,
  });
}

/** Starts a chaos mock server on an ephemeral port. */
export function createChaosServer(): ChaosServer {
  const hits: string[] = [];
  let resourceScript: ScriptedResponse[] = [];
  let tokenScript: ScriptedResponse[] = [];
  let tokenRequests = 0;
  let issuedTokens = 0;

  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      hits.push(`${request.method} ${url.pathname}`);

      if (url.pathname === "/token") {
        tokenRequests += 1;
        // A small delay widens the race window for concurrent refresh tests.
        await delay(5);
        const scripted = tokenScript.shift();
        if (scripted !== undefined) {
          if (scripted.hang === true) {
            return new Promise<Response>(() => undefined);
          }
          return toResponse(scripted);
        }
        issuedTokens += 1;
        const token = {
          access_token: `token-${issuedTokens}`,
          token_type: "Bearer",
          expires_in: 3600,
        };
        return new Response(JSON.stringify(token), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      const scripted = resourceScript.shift();
      if (scripted === undefined) {
        return new Response(JSON.stringify({ id: "default" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (scripted.delayMs !== undefined && scripted.delayMs > 0) {
        await delay(scripted.delayMs);
      }
      if (scripted.hang === true) {
        return new Promise<Response>(() => undefined);
      }
      return toResponse(scripted);
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    hits,
    tokenHits: () => tokenRequests,
    script: (responses) => {
      resourceScript = [...responses];
    },
    scriptToken: (responses) => {
      tokenScript = [...responses];
    },
    reset: () => {
      hits.length = 0;
      resourceScript = [];
      tokenScript = [];
      tokenRequests = 0;
      issuedTokens = 0;
    },
    stop: () => {
      server.stop(true);
    },
  };
}
