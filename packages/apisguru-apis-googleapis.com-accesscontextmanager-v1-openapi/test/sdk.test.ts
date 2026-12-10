import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { AccessContextManagerClient, ApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): AccessContextManagerClient {
  return new AccessContextManagerClient({
    baseUrl: "https://accesscontextmanager.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("AccessContextManagerClient", () => {
  test("listAccessPolicies issues a bearer-authenticated GET with query flags", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { accessPolicies: [{ name: "accessPolicies/1" }] }));
    const client = makeClient(fetch);
    const res = await client.listAccessPolicies({ parent: "organizations/123", pageSize: 10 }, { prettyPrint: true });
    expect(res.accessPolicies).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://accesscontextmanager.googleapis.com/v1/accessPolicies?prettyPrint=true&pageSize=10&parent=organizations%2F123"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createAccessPolicy sends a JSON body and returns the long-running operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create-policy", done: false }));
    const client = makeClient(fetch);
    const op = await client.createAccessPolicy({ parent: "organizations/123", title: "corp" });
    expect(op.name).toBe("operations/create-policy");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ parent: "organizations/123", title: "corp" });
  });

  test("getGcpUserAccessBinding interpolates a multi-segment resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "organizations/256/gcpUserAccessBindings/b3" }));
    const client = makeClient(fetch);
    const binding = await client.getGcpUserAccessBinding("organizations/256/gcpUserAccessBindings/b3", { filter: "CEL" });
    expect(binding.name).toBe("organizations/256/gcpUserAccessBindings/b3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://accesscontextmanager.googleapis.com/v1/organizations/256/gcpUserAccessBindings/b3?filter=CEL"
    );
  });

  test("patchGcpUserAccessBinding forwards the update mask as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/patch" }));
    const client = makeClient(fetch);
    await client.patchGcpUserAccessBinding(
      "organizations/256/gcpUserAccessBindings/b3",
      { accessLevels: ["accessPolicies/9522/accessLevels/trusted"] },
      { updateMask: "access_levels" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://accesscontextmanager.googleapis.com/v1/organizations/256/gcpUserAccessBindings/b3?updateMask=access_levels"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ accessLevels: ["accessPolicies/9522/accessLevels/trusted"] });
  });

  test("cancelOperation keeps the custom verb suffix after the interpolated name", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.cancelOperation("operations/abc", {})).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://accesscontextmanager.googleapis.com/v1/operations/abc:cancel");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { supportedServices: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listServices();
    expect(res.supportedServices).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Not found" } }));
    const client = makeClient(fetch);
    const err = await client.getService("storage.googleapis.com").catch((e: unknown) => e);
    expect(err instanceof ApiError).toBe(true);
    const apiError = err as ApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AccessContextManagerClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.testIamPermissions("accessPolicies/1", { permissions: ["accesscontextmanager.policies.get"] });
    await client.testIamPermissions("accessPolicies/1", { permissions: ["accesscontextmanager.policies.get"] });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends defined query values", () => {
    const url = buildUrl(
      "https://accesscontextmanager.googleapis.com",
      "/v1/{parent}/accessLevels",
      { parent: "accessPolicies/9522" },
      { pageSize: 5, pageToken: undefined }
    );
    expect(url).toBe("https://accesscontextmanager.googleapis.com/v1/accessPolicies/9522/accessLevels?pageSize=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://accesscontextmanager.googleapis.com", "/v1/{name}", { name: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/services")).toThrow();
  });

  test("strips CR/LF from query values instead of injecting headers", () => {
    const url = buildUrl("https://accesscontextmanager.googleapis.com", "/v1/services", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://accesscontextmanager.googleapis.com", "/v1/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("list_access_levels handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { accessLevels: [{ name: "accessPolicies/1/accessLevels/a" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_access_levels", { parent: "accessPolicies/1", pageSize: 2 }, client);
    expect(result).toEqual({ accessLevels: [{ name: "accessPolicies/1/accessLevels/a" }] });
    expect(calls[0]?.url).toBe(
      "https://accesscontextmanager.googleapis.com/v1/accessPolicies/1/accessLevels?pageSize=2"
    );
  });

  test("create_service_perimeter validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create-perimeter" }));
    const client = makeClient(fetch);
    const body = { title: "prod", status: { resources: ["projects/1"] }, useExplicitDryRunSpec: false };
    const result = await callMcpTool("create_service_perimeter", { parent: "accessPolicies/1", body }, client);
    expect(result).toEqual({ name: "operations/create-perimeter" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("set_iam_policy handler posts the policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "abc" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      { resource: "accessPolicies/1", body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] } } },
      client
    );
    expect(result).toEqual({ version: 3, etag: "abc" });
    expect(calls[0]?.url).toBe("https://accesscontextmanager.googleapis.com/v1/accessPolicies/1:setIamPolicy");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "storage.googleapis.com", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "storage.googleapis.com" }).success).toBe(true);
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
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package lives under the expected packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-accesscontextmanager-v1-openapi", "test"))).toBe(true);
  });
});
