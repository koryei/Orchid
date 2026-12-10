import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { FirebaseRulesClient, FirebaseRulesError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; getToken?: () => string } = {}
): FirebaseRulesClient {
  return new FirebaseRulesClient({
    baseUrl: "https://firebaserules.googleapis.com",
    token: extra.getToken ? undefined : "test-token",
    getToken: extra.getToken,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const RULESET_NAME = "projects/demo/rulesets/abc123";

describe("FirebaseRulesClient", () => {
  test("getRuleset issues a bearer-authenticated GET on the ruleset resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: RULESET_NAME, source: { files: [] } }));
    const client = makeClient(fetch);
    const ruleset = await client.getRuleset(RULESET_NAME);
    expect(ruleset.name).toBe(RULESET_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://firebaserules.googleapis.com/v1/${RULESET_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getRuleset forwards Google common query parameters using their wire names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: RULESET_NAME }));
    const client = makeClient(fetch);
    await client.getRuleset(RULESET_NAME, { xgafv: "2", prettyPrint: true, quotaUser: "worker-1", alt: "json" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("deleteRuleset tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteRuleset(RULESET_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://firebaserules.googleapis.com/v1/${RULESET_NAME}`);
  });

  test("patchRelease sends a JSON body to the release resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/demo/releases/prod" }));
    const client = makeClient(fetch);
    const release = await client.patchRelease("projects/demo/releases/prod", {
      release: { rulesetName: RULESET_NAME },
      updateMask: "ruleset_name",
    });
    expect(release.name).toBe("projects/demo/releases/prod");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      release: { rulesetName: RULESET_NAME },
      updateMask: "ruleset_name",
    });
  });

  test("listReleases appends filter, pageSize and pageToken query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { releases: [{ name: "projects/demo/releases/prod" }], nextPageToken: "" })
    );
    const client = makeClient(fetch);
    const page = await client.listReleases("projects/demo", {
      filter: "name=prod*",
      pageSize: 25,
      pageToken: "cursor-2",
    });
    expect(page.releases).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo/releases");
    expect(url.searchParams.get("filter")).toBe("name=prod*");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor-2");
  });

  test("createRelease posts the release body and returns the created release", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/demo/releases/beta" }));
    const client = makeClient(fetch);
    const release = await client.createRelease("projects/demo", {
      name: "projects/demo/releases/beta",
      rulesetName: RULESET_NAME,
    });
    expect(release.name).toBe("projects/demo/releases/beta");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://firebaserules.googleapis.com/v1/projects/demo/releases");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      name: "projects/demo/releases/beta",
      rulesetName: RULESET_NAME,
    });
  });

  test("listRulesets and createRuleset target the rulesets collection", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { rulesets: [] }) : jsonResponse(200, { name: RULESET_NAME })
    );
    const client = makeClient(fetch);
    await client.listRulesets("projects/demo", { pageSize: 10 });
    const created = await client.createRuleset("projects/demo", {
      source: { files: [{ name: "rules.rules", content: "service cloud.firestore;" }] },
    });
    expect(created.name).toBe(RULESET_NAME);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.url).toBe("https://firebaserules.googleapis.com/v1/projects/demo/rulesets");
  });

  test("getReleaseExecutable preserves the literal colon suffix on the path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { rulesetName: RULESET_NAME, executableVersion: "FIREBASE_RULES_EXECUTABLE_V2" })
    );
    const client = makeClient(fetch);
    const executable = await client.getReleaseExecutable("projects/demo/releases/prod", {
      executableVersion: "FIREBASE_RULES_EXECUTABLE_V2",
    });
    expect(executable.executableVersion).toBe("FIREBASE_RULES_EXECUTABLE_V2");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo/releases/prod:getExecutable");
    expect(url.searchParams.get("executableVersion")).toBe("FIREBASE_RULES_EXECUTABLE_V2");
  });

  test("testRuleset posts the source and test suite", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { issues: [], testResults: [{ state: "SUCCESS" }] })
    );
    const client = makeClient(fetch);
    const result = await client.testRuleset("projects/demo", {
      source: { files: [{ name: "rules.rules", content: "service cloud.firestore;" }] },
      testSuite: { testCases: [{ expectation: "ALLOW" }] },
    });
    expect(result.testResults).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://firebaserules.googleapis.com/v1/projects/demo:test");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: 503 } }) : jsonResponse(200, { name: RULESET_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const ruleset = await client.getRuleset(RULESET_NAME);
    expect(ruleset.name).toBe(RULESET_NAME);
    expect(calls).toHaveLength(2);
  });

  test("honours the Retry-After hint on a 429 response", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { code: 429 } }, { "Retry-After": "1" })
        : jsonResponse(200, { name: RULESET_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    const started = Date.now();
    await client.getRuleset(RULESET_NAME);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a FirebaseRulesError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Ruleset not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getRuleset(RULESET_NAME).catch((failure: unknown) => failure);
    expect(err instanceof FirebaseRulesError).toBe(true);
    const apiError = err as FirebaseRulesError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Ruleset not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = makeClient(fetch, {
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getRuleset(RULESET_NAME);
    await client.getRuleset(RULESET_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters segment by segment and appends query strings", () => {
    const url = buildUrl(
      "https://firebaserules.googleapis.com",
      "/v1/{name}",
      { name: "projects/my project/rulesets/abc" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://firebaserules.googleapis.com/v1/projects/my%20project/rulesets/abc?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://firebaserules.googleapis.com", "/v1/{name}", { name: "projects/../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: RULESET_NAME })).toThrow();
  });

  test("rejects CRLF injection in path values", () => {
    expect(() =>
      buildUrl("https://firebaserules.googleapis.com", "/v1/{name}", { name: "projects/demo\r\nX-Injected: 1" })
    ).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_ruleset handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: RULESET_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_ruleset", { name: RULESET_NAME }, client);
    expect(result).toEqual({ name: RULESET_NAME });
    expect(calls[0]?.url).toBe(`https://firebaserules.googleapis.com/v1/${RULESET_NAME}`);
  });

  test("test_ruleset handler validates and forwards the request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { testResults: [{ state: "SUCCESS" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "test_ruleset",
      {
        name: "projects/demo",
        body: { source: { files: [{ name: "rules.rules", content: "service cloud.firestore;" }] } },
      },
      client
    );
    expect(result).toEqual({ testResults: [{ state: "SUCCESS" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      source: { files: [{ name: "rules.rules", content: "service cloud.firestore;" }] },
    });
  });

  test("list_releases handler forwards pagination arguments", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { releases: [] }));
    const client = makeClient(fetch);
    await callMcpTool("list_releases", { name: "projects/demo", pageSize: 5, filter: "name=prod*" }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo/releases");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("name=prod*");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_ruleset");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: RULESET_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: RULESET_NAME }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-firebaserules-v1-openapi", "test"))).toBe(
      true
    );
  });
});
