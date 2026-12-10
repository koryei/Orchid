import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ServiceBrokerClient, ServiceBrokerApiError, SDK_ENDPOINTS, buildUrl, toWireQuery } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ServiceBrokerClient {
  return new ServiceBrokerClient({
    baseUrl: "https://servicebroker.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ServiceBrokerClient", () => {
  test("getIamPolicy issues a bearer-authenticated GET with the requested policy version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "abc" }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/p1/topics/t1", { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://servicebroker.googleapis.com/v1/projects/p1/topics/t1:getIamPolicy?options.requestedPolicyVersion=3"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("getIamPolicy omits the policy version query when it is not supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.getIamPolicy("projects/p1");
    expect(calls[0]?.url).toBe("https://servicebroker.googleapis.com/v1/projects/p1:getIamPolicy");
  });

  test("setIamPolicy posts the policy body as JSON", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const body = { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.com"] }] } };
    const policy = await client.setIamPolicy("projects/p1", body);
    expect(policy.bindings).toEqual([]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://servicebroker.googleapis.com/v1/projects/p1:setIamPolicy");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("testIamPermissions forwards the permission list and maps common query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["resourcemanager.projects.get"] }));
    const client = makeClient(fetch);
    const result = await client.testIamPermissions(
      "projects/p1",
      { permissions: ["resourcemanager.projects.get", "resourcemanager.projects.list"] },
      { dollarXgafv: "2", prettyPrint: false, quotaUser: "quota-1" }
    );
    expect(result.permissions).toEqual(["resourcemanager.projects.get"]);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p1:testIamPermissions");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      permissions: ["resourcemanager.projects.get", "resourcemanager.projects.list"],
    });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { version: 1 })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const policy = await client.getIamPolicy("projects/p1");
    expect(policy.version).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" }) : jsonResponse(200, {})
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.getIamPolicy("projects/p1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ServiceBrokerApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(403, { error: { code: 403, message: "Permission denied" } }));
    const client = makeClient(fetch);
    const err = await client.getIamPolicy("projects/p1").catch((caught: unknown) => caught);
    expect(err instanceof ServiceBrokerApiError).toBe(true);
    const apiError = err as ServiceBrokerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Permission denied");
  });

  test("does not retry a non-retryable 404 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { error: { message: "not found" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.setIamPolicy("projects/missing", {})).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("tolerates an empty 200 response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.testIamPermissions("projects/p1", {})).resolves.toBeUndefined();
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ServiceBrokerClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getIamPolicy("projects/p1");
    await client.getIamPolicy("projects/p1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new ServiceBrokerClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 10 });
    await expect(client.getIamPolicy("projects/p1")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("preserves hierarchical resource segments and appends query strings", () => {
    const url = buildUrl(
      "https://servicebroker.googleapis.com",
      "/v1/{resource}:getIamPolicy",
      { resource: "projects/p 1/topics/t1" },
      { "options.requestedPolicyVersion": 3, fields: undefined }
    );
    expect(url).toBe(
      "https://servicebroker.googleapis.com/v1/projects/p%201/topics/t1:getIamPolicy?options.requestedPolicyVersion=3"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://servicebroker.googleapis.com", "/v1/{resource}:getIamPolicy", { resource: "projects/../admin" })
    ).toThrow();
  });

  test("rejects backslashes and control characters", () => {
    expect(() =>
      buildUrl("https://servicebroker.googleapis.com", "/v1/{resource}", { resource: "projects\\p1" })
    ).toThrow();
    expect(() =>
      buildUrl("https://servicebroker.googleapis.com", "/v1/{resource}", { resource: "projects/p1\r\nX-Evil: 1" })
    ).toThrow();
  });

  test("rejects missing path parameters and non-http protocols", () => {
    expect(() => buildUrl("https://servicebroker.googleapis.com", "/v1/{resource}")).toThrow(
      "Missing required path parameter"
    );
    expect(() => buildUrl("file:///etc/passwd", "/v1/x")).toThrow("Unsupported protocol");
  });

  test("toWireQuery maps typed options onto their wire names", () => {
    expect(toWireQuery({ dollarXgafv: "1", accessToken: "tok", uploadProtocol: "raw" })).toEqual({
      "$.xgafv": "1",
      oauth_token: undefined,
      callback: undefined,
      alt: undefined,
      key: undefined,
      access_token: "tok",
      upload_protocol: "raw",
      prettyPrint: undefined,
      quotaUser: undefined,
      fields: undefined,
      uploadType: undefined,
    });
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and metadata", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.name.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_iam_policy handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "e" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_iam_policy", { resource: "projects/p1", requestedPolicyVersion: 3 }, client);
    expect(result).toEqual({ version: 3, etag: "e" });
    expect(calls[0]?.url).toBe(
      "https://servicebroker.googleapis.com/v1/projects/p1:getIamPolicy?options.requestedPolicyVersion=3"
    );
  });

  test("set_iam_policy handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      { resource: "projects/p1", body: { policy: { version: 3, bindings: [{ role: "roles/editor", members: ["user:a@b.com"] }] } } },
      client
    );
    expect(result).toEqual({ version: 3 });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/editor", members: ["user:a@b.com"] }] },
    });
  });

  test("test_iam_permissions handler returns the granted permissions", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["a.b"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "test_iam_permissions",
      { resource: "projects/p1", body: { permissions: ["a.b", "c.d"] } },
      client
    );
    expect(result).toEqual({ permissions: ["a.b"] });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ permissions: ["a.b", "c.d"] });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_iam_policy");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: "projects/p1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: "projects/../p1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: "projects/p1", requestedPolicyVersion: 9 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resource: "projects/p1" }).success).toBe(true);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-servicebroker-v1-openapi", "test"))).toBe(
      true
    );
  });
});
