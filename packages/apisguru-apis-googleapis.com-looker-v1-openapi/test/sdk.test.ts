import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { LookerApiError, LookerClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): LookerClient {
  return new LookerClient({
    baseUrl: "https://looker.googleapis.com/",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const BASE = "https://looker.googleapis.com";

describe("LookerClient", () => {
  test("getOperation issues a bearer-authenticated GET on the operation path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "projects/p/locations/l/operations/op-1", done: true })
    );
    const client = makeClient(fetch);
    const op = await client.getOperation("projects/p/locations/l/operations/op-1");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/locations/l/operations/op-1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("deleteOperation forwards the force query flag", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await client.deleteOperation("projects/p/locations/l/operations/op-1", { force: true });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/locations/l/operations/op-1?force=true`);
  });

  test("patchInstance sends a JSON body with the update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/locations/l/instances/i" }));
    const client = makeClient(fetch);
    await client.patchInstance(
      "projects/p/locations/l/instances/i",
      { publicIpEnabled: true },
      { updateMask: "publicIpEnabled" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/locations/l/instances/i?updateMask=publicIpEnabled`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ publicIpEnabled: true });
  });

  test("listLocations serializes pagination and filter query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [{ locationId: "us" }] }));
    const client = makeClient(fetch);
    const res = await client.listLocations("projects/p", { filter: "displayName=tokyo", pageSize: 10 });
    expect(res.locations?.[0]?.locationId).toBe("us");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("createInstance posts the instance body with an instanceId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/locations/l/operations/op" }));
    const client = makeClient(fetch);
    await client.createInstance("projects/p/locations/l", { platformEdition: "LOOKER_CORE_TRIAL" }, { instanceId: "my-inst" });
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p/locations/l/instances");
    expect(url.searchParams.get("instanceId")).toBe("my-inst");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ platformEdition: "LOOKER_CORE_TRIAL" });
  });

  test("getIamPolicy passes options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/p/locations/l/instances/i/backups/b", {
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p/locations/l/instances/i/backups/b:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("testIamPermissions returns the granted permission subset", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["looker.instances.get"] }));
    const client = makeClient(fetch);
    const res = await client.testIamPermissions("projects/p/locations/l/instances/i", {
      permissions: ["looker.instances.get", "looker.instances.delete"],
    });
    expect(res.permissions).toEqual(["looker.instances.get"]);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      permissions: ["looker.instances.get", "looker.instances.delete"],
    });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listOperations("projects/p/locations/l");
    expect(res.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 and surfaces LookerApiError on exhaustion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const err = await client.listInstances("projects/p/locations/l").catch((e: unknown) => e);
    expect(err instanceof LookerApiError).toBe(true);
    expect((err as LookerApiError).status).toBe(429);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a LookerApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Instance not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.listInstances("projects/p/locations/l").catch((e: unknown) => e);
    expect(err instanceof LookerApiError).toBe(true);
    const apiError = err as LookerApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Instance not found");
  });

  test("tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.cancelOperation("projects/p/locations/l/operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/locations/l/operations/op-1:cancel`);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new LookerClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.exportInstance("projects/p/locations/l/instances/i", { gcsUri: "gs://bucket/folder" });
    await client.importInstance("projects/p/locations/l/instances/i", { gcsUri: "gs://bucket/folder" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("sends the api key as the key query parameter when configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new LookerClient({ fetch, apiKey: "api-key-1", maxRetries: 0 });
    await client.restartInstance("projects/p/locations/l/instances/i");
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("key")).toBe("api-key-1");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends defined query values only", () => {
    const url = buildUrl(
      "https://looker.googleapis.com/",
      "/v1/{parent}/instances",
      { parent: "projects/my project/locations/us" },
      { pageSize: 5, pageToken: undefined }
    );
    expect(url).toBe(`${BASE}/v1/projects/my%20project/locations/us/instances?pageSize=5`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://looker.googleapis.com/", "/v1/{name}", { name: "../admin" })).toThrow();
    expect(() => buildUrl("https://looker.googleapis.com/", "/v1/{name}", { name: "a\\b" })).toThrow();
    expect(() => buildUrl("https://looker.googleapis.com/", "/v1/{name}", { name: "a%2Fb" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://looker.googleapis.com/", "/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/x")).toThrow();
  });

  test("does not emit CRLF from query values", () => {
    const url = buildUrl("https://looker.googleapis.com/", "/v1/x", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint, each with schema, description and handler", () => {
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

  test("list_instances handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { instances: [{ name: "projects/p/locations/l/instances/i" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_instances", { parent: "projects/p/locations/l" }, client);
    expect(result).toEqual({ instances: [{ name: "projects/p/locations/l/instances/i" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/locations/l/instances`);
  });

  test("set_iam_policy handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [{ role: "roles/viewer" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      {
        resource: "projects/p/locations/l/instances/i",
        body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } },
      },
      client
    );
    expect(result).toEqual({ version: 3, bindings: [{ role: "roles/viewer" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(String(calls[0]?.url)).pathname).toBe("/v1/projects/p/locations/l/instances/i:setIamPolicy");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p/operations/op", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p/operations/op" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ name: "../escape" }).success).toBe(false);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-looker-v1-openapi", "test"))).toBe(true);
  });
});
