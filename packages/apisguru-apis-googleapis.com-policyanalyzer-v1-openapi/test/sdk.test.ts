import { describe, expect, test } from "bun:test";
import { PolicyAnalyzerClient, PolicyAnalyzerError, SDK_ENDPOINTS, buildUrl, encodePathValue } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string; token?: string } = {}
): PolicyAnalyzerClient {
  return new PolicyAnalyzerClient({
    token: extra.token ?? "test-token",
    apiKey: extra.apiKey,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const PARENT = "projects/my-project/locations/global/activityTypes/serviceAccountLastAuthentication";

describe("PolicyAnalyzerClient", () => {
  test("queryActivities issues a bearer-authenticated GET on the activities path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { activities: [{ activityType: "serviceAccountLastAuthentication" }], nextPageToken: "tok-2" })
    );
    const client = makeClient(fetch);
    const result = await client.queryActivities({ parent: PARENT });
    expect(result.activities).toHaveLength(1);
    expect(result.nextPageToken).toBe("tok-2");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://policyanalyzer.googleapis.com/v1/${PARENT}/activities:query`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("queryActivities forwards filter, pageSize and pageToken as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { activities: [] }));
    const client = makeClient(fetch);
    await client.queryActivities({
      parent: PARENT,
      filter: "activities.full_resource_name {=} //cloudresourcemanager.googleapis.com/projects/p",
      pageSize: 25,
      pageToken: "tok-1",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${PARENT}/activities:query`);
    expect(url.searchParams.get("filter")).toBe(
      "activities.full_resource_name {=} //cloudresourcemanager.googleapis.com/projects/p"
    );
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok-1");
  });

  test("apiKey is sent as the key query parameter alongside Google tuning parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { apiKey: "api-key-123" });
    await client.queryActivities({ parent: PARENT, prettyPrint: true, alt: "json", quotaUser: "tester" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("key")).toBe("api-key-123");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { activities: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.queryActivities({ parent: PARENT });
    expect(result.activities).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a PolicyAnalyzerError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(403, { error: { code: 403, message: "Permission denied", status: "PERMISSION_DENIED" } })
    );
    const client = makeClient(fetch);
    const err = await client.queryActivities({ parent: PARENT }).catch((e: unknown) => e);
    expect(err instanceof PolicyAnalyzerError).toBe(true);
    const apiError = err as PolicyAnalyzerError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Permission denied");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new PolicyAnalyzerClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.queryActivities({ parent: PARENT });
    await client.queryActivities({ parent: PARENT });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("tolerates an empty response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.queryActivities({ parent: PARENT })).resolves.toBeUndefined();
  });
});

describe("buildUrl", () => {
  test("keeps hierarchical resource names intact and appends query strings", () => {
    const url = buildUrl(
      "https://policyanalyzer.googleapis.com",
      "/v1/{parent}/activities:query",
      { parent: PARENT },
      { pageSize: 10, filter: undefined }
    );
    expect(url).toBe(`https://policyanalyzer.googleapis.com/v1/${PARENT}/activities:query?pageSize=10`);
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://policyanalyzer.googleapis.com", "/v1/{parent}/activities:query", { parent: "projects/../../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{parent}/activities:query", { parent: PARENT })).toThrow();
  });

  test("rejects percent-escapes and control characters in path values", () => {
    expect(() => encodePathValue("projects/%2e%2e/locations/global")).toThrow();
    expect(() => encodePathValue("projects/p\r\nX-Injected: 1")).toThrow();
    expect(() => encodePathValue("")).toThrow();
  });

  test("encodes unsafe characters but preserves separators", () => {
    expect(encodePathValue("projects/a b/locations/global")).toBe("projects/a%20b/locations/global");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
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

  test("query_activities handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { activities: [{ activityType: "t" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("query_activities", { parent: PARENT, pageSize: 5 }, client);
    expect(result).toEqual({ activities: [{ activityType: "t" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${PARENT}/activities:query`);
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("query_activities");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "not-a-resource" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("handler rejects unvalidated input before touching the network", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS_BY_NAME.get("query_activities");
    await expect(tool?.handler({ parent: PARENT, pageSize: "many" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "PUT", "DELETE"]).toContain(ep.method);
    }
  });
});
