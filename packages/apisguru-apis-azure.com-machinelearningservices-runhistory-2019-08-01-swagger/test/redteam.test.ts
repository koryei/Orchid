import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RunHistoryClient,
  createClient,
  sanitizePayload,
  type CreateRun,
  type FetchLike,
  type WorkspaceScope,
} from "../src/client";
import { boundedJsonRecord, inspectJson, safeStringMap, scrubSecrets } from "../src/guard";
import { HARDENED_MCP_SERVER } from "../src/safeServer";
import { deepNest, oversizedString, pollutedObject, pollutedStringMap } from "../redteam-guard";

const SCOPE: WorkspaceScope = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-ml",
  workspaceName: "ws-ml",
};

const EXPERIMENT = "exp-1";
const RUN = "run-1";
const TOKEN = "super-secret-bearer-token";

interface Recorded {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recorder(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red-team: SSRF and origin override", () => {
  test("rejects an absolute-URL path that overrides the configured host", () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new RunHistoryClient({ fetch, baseUrl: "https://azure.local" });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Invalid request path");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("Invalid request path");
    expect(() => client.buildUrl("/history\\..\\admin")).toThrow("Invalid request path");
    expect(calls).toHaveLength(0);
  });

  test("rejects non-http protocols and keeps the request on the configured origin", async () => {
    const { fetch, calls } = recorder(() => json({ value: [] }));
    expect(() => new RunHistoryClient({ baseUrl: "ftp://azure.local" }).buildUrl("/history")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new RunHistoryClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/history")).toThrow(
      "Unsupported protocol"
    );
    const client = createClient({ fetch, baseUrl: "https://azure.local" });
    await client.queryExperiments(SCOPE, { top: 1 });
    const first = calls[0];
    expect(first === undefined ? "" : new URL(first.url).origin).toBe("https://azure.local");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("rejects raw traversal segments in every path parameter", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new RunHistoryClient({ fetch });
    await expect(client.getRun(SCOPE, "../secrets", RUN)).rejects.toThrow("Invalid path parameter: experimentName");
    await expect(client.getRun(SCOPE, EXPERIMENT, "..")).rejects.toThrow("Invalid path parameter: runId");
    await expect(client.getExperimentById(SCOPE, "a/b")).rejects.toThrow("Invalid path parameter: experimentId");
    await expect(client.getRunMetric(SCOPE, EXPERIMENT, "..\\..\\admin")).rejects.toThrow(
      "Invalid path parameter: metricId"
    );
    await expect(client.getRun(SCOPE, EXPERIMENT, "")).rejects.toThrow("Missing path parameter: runId");
    expect(calls).toHaveLength(0);
  });

  test("rejects percent-encoded traversal and encoded separators", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new RunHistoryClient({ fetch });
    await expect(client.getRun(SCOPE, "%2e%2e", RUN)).rejects.toThrow("Invalid path parameter: experimentName");
    await expect(client.getRun(SCOPE, "%2E%2E%2Fadmin", RUN)).rejects.toThrow("Invalid path parameter: experimentName");
    await expect(client.getRun(SCOPE, EXPERIMENT, "a%2Fb")).rejects.toThrow("Invalid path parameter: runId");
    await expect(client.getRun(SCOPE, EXPERIMENT, "a%5Cb")).rejects.toThrow("Invalid path parameter: runId");
    await expect(client.getRun(SCOPE, EXPERIMENT, "%00null")).rejects.toThrow("Invalid path parameter: runId");
    await expect(client.getRun(SCOPE, EXPERIMENT, "%2e%2e%2f")).rejects.toThrow("Invalid path parameter: runId");
    expect(calls).toHaveLength(0);

    await client.getRun(SCOPE, EXPERIMENT, "100%zz");
    const first = calls[0];
    const url = new URL(first === undefined ? "" : first.url);
    expect(url.pathname.endsWith("/runs/100%25zz")).toBe(true);
  });

  test("encodes legitimate parameter values instead of injecting path segments", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new RunHistoryClient({ fetch });
    await client.getRun(SCOPE, "exp with space", "run:1");
    const first = calls[0];
    const url = new URL(first === undefined ? "" : first.url);
    expect(url.pathname).toContain("/experiments/exp%20with%20space/runs/run%3A1");
    expect(url.pathname.split("/").includes("..")).toBe(false);
  });
});

describe("red-team: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype keys from JSON bodies", async () => {
    const { fetch, calls } = recorder(() => json({ runId: RUN }));
    const client = new RunHistoryClient({ fetch });
    const hostile = { ...pollutedObject(), runId: "run-1" } as unknown as CreateRun;
    await client.patchRun(SCOPE, EXPERIMENT, RUN, hostile);
    const first = calls[0];
    expect(JSON.parse(first === undefined ? "{}" : (first.body ?? "{}"))).toEqual({ runId: "run-1" });
    const probe = {} as Record<string, unknown>;
    expect(probe["polluted"]).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("sanitizePayload strips nested polluting keys and keeps arrays intact", () => {
    const hostile = JSON.parse('{"runs":[{"__proto__":{"x":1},"runId":"r1","tags":{"constructor":"c","ok":"v"}}]}');
    const clean = sanitizePayload(hostile);
    expect(JSON.parse(JSON.stringify(clean))).toEqual({ runs: [{ runId: "r1", tags: { ok: "v" } }] });
    expect(({} as Record<string, unknown>)["x"]).toBeUndefined();
  });

  test("MCP dictionary schemas refuse polluting keys and accept plain maps", () => {
    expect(safeStringMap.safeParse(pollutedStringMap()).success).toBe(false);
    expect(safeStringMap.safeParse({ a: "b" }).success).toBe(true);
    expect(boundedJsonRecord.safeParse(JSON.parse('{"__proto__":{"x":1}}')).success).toBe(false);
    expect(boundedJsonRecord.safeParse({ a: [1, { b: true }] }).success).toBe(true);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in custom headers, header names and the bearer token", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const badValue = new RunHistoryClient({ fetch, headers: { "X-Bad": "a\r\nSet-Cookie: owned=1" } });
    await expect(badValue.getExperiment(SCOPE, EXPERIMENT)).rejects.toThrow("Invalid CRLF sequence in header value");
    const badName = new RunHistoryClient({ fetch, headers: { "X-Bad\r\nX-Owned": "1" } });
    await expect(badName.getExperiment(SCOPE, EXPERIMENT)).rejects.toThrow("Invalid CRLF sequence in header value");
    const badToken = new RunHistoryClient({ fetch, token: `${TOKEN}\r\nX-Owned: 1` });
    await expect(badToken.getExperiment(SCOPE, EXPERIMENT)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS, oversized payload and deep nesting", () => {
  test("refuses deeply nested JSON bodies before they are serialized", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new RunHistoryClient({ fetch });
    const deep = deepNest(80, { runId: RUN });
    await expect(client.patchRun(SCOPE, EXPERIMENT, RUN, deep as unknown as CreateRun)).rejects.toThrow(
      "Request body exceeds the maximum nesting depth"
    );
    expect(calls).toHaveLength(0);
  });

  test("inspectJson neutralises deep nesting, oversized strings and hostile keys without recursing", () => {
    expect(inspectJson(deepNest(64, { leaf: true })).ok).toBe(false);
    expect(inspectJson({ payload: oversizedString() }).ok).toBe(false);
    expect(inspectJson(JSON.parse('{"__proto__":{"x":1}}')).ok).toBe(false);
    expect(inspectJson({ ok: ["a", 1, { b: true }] }).ok).toBe(true);
  });

  test("hardened MCP server refuses hostile input before Zod parses it", async () => {
    const nested = await HARDENED_MCP_SERVER.callTool("runs_get", {
      ...SCOPE,
      experimentName: EXPERIMENT,
      ...deepNest(40, { runId: RUN }),
    });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text.startsWith("Rejected input:")).toBe(true);

    const oversized = await HARDENED_MCP_SERVER.callTool("runs_get", {
      ...SCOPE,
      experimentName: oversizedString(),
      runId: RUN,
    });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("maximum length");

    const polluted = await HARDENED_MCP_SERVER.callTool(
      "runs_get",
      JSON.parse(
        '{"subscriptionId":"s","resourceGroupName":"r","workspaceName":"w","experimentName":"e","runId":"r","__proto__":{"x":1}}'
      )
    );
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Forbidden object key");
  });
});

describe("red-team: token leakage and concurrent refresh races", () => {
  test("ApiError messages never contain the bearer token", async () => {
    const { fetch } = recorder(() => json({ message: `leaked ${TOKEN}` }, 403));
    const client = new RunHistoryClient({ fetch, token: TOKEN, maxRetries: 0 });
    const error = await client.getRun(SCOPE, EXPERIMENT, RUN).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(TOKEN);
      const expected =
        `HTTP 403 for GET /history/v1.0/subscriptions/${SCOPE.subscriptionId}` +
        `/resourceGroups/${SCOPE.resourceGroupName}` +
        `/providers/Microsoft.MachineLearningServices/workspaces/${SCOPE.workspaceName}` +
        `/experiments/${EXPERIMENT}/runs/${RUN}`;
      expect(error.message).toBe(expected);
    }
  });

  test("scrubSecrets removes bearer and labelled tokens from tool output", async () => {
    expect(scrubSecrets(`Authorization: Bearer ${TOKEN}`)).not.toContain(TOKEN);
    expect(scrubSecrets(`access_token=${TOKEN}`)).not.toContain(TOKEN);
    const { fetch } = recorder(() => json({ error: `bad token ${TOKEN}` }, 401));
    const { createMcpServer } = await import("../src/mcp");
    const server = createMcpServer(new RunHistoryClient({ fetch, token: TOKEN, maxRetries: 0 }));
    const result = await server.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent retries after 429 keep each client's own token", async () => {
    const seen: string[] = [];
    const throttled = new Set<string>();
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (!throttled.has(auth)) {
        throttled.add(auth);
        return json({ message: "slow down" }, 429);
      }
      return json({ runId: RUN });
    };
    const clientA = new RunHistoryClient({ fetch: fetchImpl, token: "token-a", maxRetries: 1, baseDelayMs: 1 });
    const clientB = new RunHistoryClient({ fetch: fetchImpl, token: "token-b", maxRetries: 1, baseDelayMs: 1 });
    const results = await Promise.all([
      clientA.getRun(SCOPE, EXPERIMENT, RUN),
      clientB.getRun(SCOPE, EXPERIMENT, RUN),
    ]);
    expect(results).toHaveLength(2);
    expect(seen).toContain("Bearer token-a");
    expect(seen).toContain("Bearer token-b");
    expect(seen).toHaveLength(4);
    expect(seen.some((value) => value.includes("undefined"))).toBe(false);
  });
});
