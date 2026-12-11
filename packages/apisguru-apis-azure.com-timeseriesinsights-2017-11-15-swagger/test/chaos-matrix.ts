/**
 * A deterministic matrix of stateful chaos scenarios. Every scenario replays a
 * scripted mock plan through the real SDK (or the real MCP server) and returns
 * a short outcome string that the test suite compares with `expected`.
 */
import { OrchidClient, createRefreshableTokenSource } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createChaosServer, type ChaosStep } from "./chaos-mock";

/** Chaos family a scenario belongs to. */
export type ChaosReason = "rate-limit" | "outage" | "timeout" | "malformed" | "empty" | "oauth";

/** One replayable chaos scenario. */
export interface ChaosScenario {
  readonly name: string;
  readonly reason: ChaosReason;
  readonly expected: string;
  run(): Promise<string>;
  leakCheck(): Promise<boolean>;
}

const SUB = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "rg1";
const ENV = "env1";
const ENV_PARAMS = { resourceGroupName: RG, environmentName: ENV } as const;
const SECRET = "matrix-secret-token";

const ENVIRONMENT = { name: ENV, location: "westus", properties: { dataRetentionTime: "P31D" } };

const tick = (ms = 5): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function clientFor(steps: readonly ChaosStep[], overrides: Record<string, unknown> = {}): OrchidClient {
  const server = createChaosServer(steps);
  return new OrchidClient({ fetch: server.fetch, subscriptionId: SUB, ...overrides });
}

/** The standard leak probe: a 401 body echoing the bearer token. */
async function defaultLeakCheck(): Promise<boolean> {
  const server = createChaosServer([
    {
      kind: "json",
      body: { error: { code: "Unauthorized", message: `token ${SECRET} rejected` } },
      status: 401,
    },
  ]);
  const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB, accessToken: SECRET, maxRetries: 0 });
  const error = await client.environmentsGet(ENV_PARAMS).catch((caught: unknown) => caught);
  const message = error instanceof Error ? error.message : "";
  const mcp = createMcpServer(
    new OrchidClient({ fetch: server.fetch, subscriptionId: SUB, accessToken: SECRET, maxRetries: 0 })
  );
  const result = await mcp.callTool("environments_get", {
    subscriptionId: SUB,
    resourceGroupName: RG,
    environmentName: ENV,
  });
  const text = result.content[0]?.text ?? "";
  return message.includes(SECRET) || text.includes(SECRET);
}

function scenario(
  name: string,
  reason: ChaosReason,
  expected: string,
  run: () => Promise<string>,
  leakCheck: () => Promise<boolean> = defaultLeakCheck
): ChaosScenario {
  return { name, reason, expected, run, leakCheck };
}

/** Every scenario, at least two per chaos family. */
export const CHAOS_MATRIX: readonly ChaosScenario[] = [
  scenario(
    "429 with Retry-After is waited out",
    "rate-limit",
    "ok-after-1-retry",
    async () => {
      const client = clientFor(
        [
          { kind: "json", body: {}, status: 429, headers: { "Retry-After": "1" } },
          { kind: "json", body: ENVIRONMENT },
        ],
        { maxRetries: 1, baseDelayMs: 1 }
      );
      await client.environmentsGet(ENV_PARAMS);
      return "ok-after-1-retry";
    }
  ),
  scenario(
    "429 without Retry-After backs off exponentially",
    "rate-limit",
    "ok-after-2-retries",
    async () => {
      const server = createChaosServer([
        { kind: "json", body: {}, status: 429 },
        { kind: "json", body: {}, status: 429 },
        { kind: "json", body: ENVIRONMENT },
      ]);
      const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB, maxRetries: 2, baseDelayMs: 1 });
      await client.environmentsGet(ENV_PARAMS);
      return `ok-after-${server.calls.length - 1}-retries`;
    }
  ),
  scenario(
    "502 gateway error recovers",
    "outage",
    "ok-after-1-retry",
    async () => {
      const client = clientFor([{ kind: "json", body: {}, status: 502 }, { kind: "json", body: ENVIRONMENT }], {
        maxRetries: 1,
        baseDelayMs: 1,
      });
      await client.environmentsGet(ENV_PARAMS);
      return "ok-after-1-retry";
    }
  ),
  scenario(
    "503 then 504 then success",
    "outage",
    "ok-after-2-retries",
    async () => {
      const client = clientFor(
        [
          { kind: "json", body: {}, status: 503 },
          { kind: "json", body: {}, status: 504 },
          { kind: "json", body: ENVIRONMENT },
        ],
        { maxRetries: 2, baseDelayMs: 1 }
      );
      await client.environmentsGet(ENV_PARAMS);
      return "ok-after-2-retries";
    }
  ),
  scenario(
    "exhausted 503 retries surface ApiError",
    "outage",
    "503",
    async () => {
      const client = clientFor([{ kind: "json", body: {}, status: 503 }], { maxRetries: 1, baseDelayMs: 1 });
      const error = await client.environmentsGet(ENV_PARAMS).catch((caught: unknown) => caught);
      return error instanceof Error && "status" in error ? String((error as { status: number }).status) : "unknown";
    }
  ),
  scenario(
    "a hanging response is aborted by the timeout",
    "timeout",
    "AbortError",
    async () => {
      const client = clientFor([{ kind: "hang" }], { timeoutMs: 10, maxRetries: 0 });
      const error = await client.environmentsGet(ENV_PARAMS).catch((caught: unknown) => caught);
      return error instanceof Error ? error.name : "unknown";
    }
  ),
  scenario(
    "a timed out attempt is retried and recovers",
    "timeout",
    "recovered",
    async () => {
      const client = clientFor([{ kind: "hang" }, { kind: "json", body: ENVIRONMENT }], {
        timeoutMs: 10,
        maxRetries: 1,
        baseDelayMs: 1,
      });
      await client.environmentsGet(ENV_PARAMS);
      return "recovered";
    }
  ),
  scenario(
    "malformed JSON on 200 surfaces ApiError",
    "malformed",
    "Malformed JSON response",
    async () => {
      const client = clientFor([{ kind: "raw", text: "{oops", status: 200 }], { maxRetries: 0 });
      const error = await client.operationsList().catch((caught: unknown) => caught);
      return error instanceof Error ? error.message : "unknown";
    }
  ),
  scenario(
    "malformed JSON on 503 keeps the redacted body",
    "malformed",
    "<html>down</html>",
    async () => {
      const client = clientFor([{ kind: "raw", text: "<html>down</html>", status: 503 }], {
        maxRetries: 0,
      });
      const error = await client.operationsList().catch((caught: unknown) => caught);
      return error instanceof Error && "body" in error ? String((error as { body: unknown }).body) : "unknown";
    }
  ),
  scenario(
    "empty 204 delete resolves undefined",
    "empty",
    "undefined",
    async () => {
      const client = clientFor([{ kind: "empty", status: 204 }], { maxRetries: 0 });
      const result = await client.environmentsDelete(ENV_PARAMS);
      return String(result);
    }
  ),
  scenario(
    "empty 200 body resolves undefined",
    "empty",
    "undefined",
    async () => {
      const client = clientFor([{ kind: "raw", text: "", status: 200 }], { maxRetries: 0 });
      const result = await client.operationsList();
      return String(result);
    }
  ),
  scenario(
    "concurrent calls share one OAuth refresh",
    "oauth",
    "refreshes:1",
    async () => {
      const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }]);
      let refreshes = 0;
      const client = new OrchidClient({
        fetch: server.fetch,
        subscriptionId: SUB,
        accessToken: async () => {
          refreshes += 1;
          await tick();
          return `token-${refreshes}`;
        },
      });
      await Promise.all([
        client.environmentsGet(ENV_PARAMS),
        client.environmentsGet(ENV_PARAMS),
        client.environmentsGet(ENV_PARAMS),
      ]);
      return `refreshes:${refreshes}`;
    }
  ),
  scenario(
    "a refreshable token source rotates only after invalidation",
    "oauth",
    "token-1,token-2",
    async () => {
      let refreshes = 0;
      const source = createRefreshableTokenSource(async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      });
      const first = await source();
      source.invalidate();
      const second = await source();
      return `${first},${second}`;
    }
  ),
];

/** Every chaos family represented in the matrix. */
export const ALL_REASONS: readonly ChaosReason[] = ["rate-limit", "outage", "timeout", "malformed", "empty", "oauth"];
