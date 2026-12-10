import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(
  responder: (call: RecordedCall, index: number) => Response
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const request = new Request(input, init);
    const body = request.body ? await request.text() : undefined;
    const call: RecordedCall = {
      url: request.url,
      method: request.method,
      headers: request.headers,
      body: body && body.length > 0 ? body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

const SPEC_FILE = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-googleapis.com-tagmanager-v2-openapi.json"
);

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI document operations", () => {
    const spec = JSON.parse(readFileSync(SPEC_FILE, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(spec.paths)) {
      for (const method of methods) {
        if (ops[method]) {
          expected.push(`${method.toUpperCase()} ${p}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("MCP tool catalogue mirrors the SDK manifest", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("OrchidClient HTTP behaviour", () => {
  test("GET accounts sends auth, api key and query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ account: [{ accountId: "1", name: "Main" }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "api-key" });
    const result = await client.call<{ account: { accountId: string }[]; nextPageToken: string }>(
      "GET",
      "/tagmanager/v2/accounts",
      { query: { pageToken: "abc", includeGoogleTags: true } }
    );
    expect(result.account[0]?.accountId).toBe("1");
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call.headers.get("Accept")).toBe("application/json");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://tagmanager.googleapis.com");
    expect(url.pathname).toBe("/tagmanager/v2/accounts");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("includeGoogleTags")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(call.body).toBeUndefined();
  });

  test("POST tag create expands path params, serialises body and repeats array queries", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tagId: "42", name: "GA4" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test" });
    const parent = "accounts/1/containers/2/workspaces/3";
    const created = await client.call<{ tagId: string }>(
      "POST",
      "/tagmanager/v2/{parent}/tags",
      {
        pathParams: { parent },
        query: { type: ["pageUrl", "event"] },
        body: { name: "GA4", type: "gaawe" },
        headers: { "X-Trace": "trace-1" },
      }
    );
    expect(created.tagId).toBe("42");
    const call = calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Trace")).toBe("trace-1");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "GA4", type: "gaawe" });
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tagmanager/v2/${parent}/tags`);
    expect(url.searchParams.getAll("type")).toEqual(["pageUrl", "event"]);
  });

  test("DELETE path operation returns undefined for an empty response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("DELETE", "/tagmanager/v2/{path}", {
      pathParams: { path: "accounts/1/user_permissions/9" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]!.method).toBe("DELETE");
    expect(new URL(calls[0]!.url).pathname).toBe("/tagmanager/v2/accounts/1/user_permissions/9");
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" })
        : jsonResponse({ workspace: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ workspace: unknown[] }>("GET", "/tagmanager/v2/{parent}/workspaces", {
      pathParams: { parent: "accounts/1/containers/2" },
    });
    expect(result.workspace).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError for non-retryable HTTP failures", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { message: "Not found" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const failure = client.call("GET", "/tagmanager/v2/{path}/status", {
      pathParams: { path: "accounts/1/containers/2/workspaces/3" },
    });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  test("rejects path traversal and missing path parameters", () => {
    expect(() => expandPath("/tagmanager/v2/{path}", { path: "accounts/../../secrets" })).toThrow();
    expect(() => expandPath("/tagmanager/v2/{path}", {})).toThrow();
    const client = new OrchidClient({ fetch: async () => jsonResponse({}) });
    expect(() => client.buildUrl("https://evil.test/tagmanager/v2/accounts")).toThrow();
  });
});

describe("MCP tool handlers", () => {
  test("executes a GET tool against the mocked API", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ account: [{ accountId: "7" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tagmanager_accounts_list", { includeGoogleTags: false, alt: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]!.text)).toEqual({ account: [{ accountId: "7" }] });
    const url = new URL(calls[0]!.url);
    expect(url.searchParams.get("includeGoogleTags")).toBe("false");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("executes a POST tool with body and path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ zoneId: "z1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tagmanager_accounts_containers_workspaces_zones_create", {
      parent: "accounts/1/containers/2/workspaces/3",
      body: { name: "Zone A" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]!.method).toBe("POST");
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual({ name: "Zone A" });
    expect(new URL(calls[0]!.url).pathname).toBe(
      "/tagmanager/v2/accounts/1/containers/2/workspaces/3/zones"
    );
  });

  test("maps the xgafv parameter to the $.xgafv query name", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ snippet: "<script></script>" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tagmanager_accounts_containers_snippet", {
      path: "accounts/1/containers/2",
      xgafv: "2",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]!.url).searchParams.get("$.xgafv")).toBe("2");
  });

  test("returns isError for schema violations and API failures", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("tagmanager_accounts_list", { unknownParam: 1 });
    expect(invalid.isError).toBe(true);
    const failing = await server.callTool("tagmanager_accounts_containers_versions_live", {
      parent: "accounts/1/containers/2",
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text).toContain("500");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("exposes listTools with strict Zod schemas for every tool", () => {
    const listed = MCP_SERVER.listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success || tool.path.includes("{")).toBe(true);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});
