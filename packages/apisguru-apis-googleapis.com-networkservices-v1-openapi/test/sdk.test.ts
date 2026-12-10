import { describe, expect, test } from "bun:test";
import {
  NetworkServicesClient,
  NetworkServicesError,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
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
): NetworkServicesClient {
  return new NetworkServicesClient({
    baseUrl: "https://networkservices.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const PROJECT = "projects/demo-project/locations/global";

describe("NetworkServicesClient", () => {
  test("getTlsRoute issues a bearer-authenticated GET with nested resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: `${PROJECT}/tlsRoutes/r1` }));
    const client = makeClient(fetch);
    const route = await client.getTlsRoute(`${PROJECT}/tlsRoutes/r1`);
    expect(route.name).toBe(`${PROJECT}/tlsRoutes/r1`);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://networkservices.googleapis.com/v1/projects/demo-project/locations/global/tlsRoutes/r1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("deleteTlsRoute forwards the requestId query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.deleteTlsRoute(`${PROJECT}/tlsRoutes/r1`, { requestId: "abc" });
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain("?requestId=abc");
  });

  test("updateTlsRoute sends a JSON body and updateMask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2" }));
    const client = makeClient(fetch);
    await client.updateTlsRoute(`${PROJECT}/tlsRoutes/r1`, { description: "updated" }, { updateMask: "description" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "updated" });
    expect(calls[0]?.url).toContain("updateMask=description");
  });

  test("listEndpointPolicies maps pagination parameters onto the query string", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { endpointPolicies: [], nextPageToken: "t2" }));
    const client = makeClient(fetch);
    const page = await client.listEndpointPolicies(PROJECT, { pageSize: 10, pageToken: "t1" });
    expect(page.nextPageToken).toBe("t2");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo-project/locations/global/endpointPolicies");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("createGateway posts the body with the gatewayId query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    await client.createGateway(PROJECT, { type: "OPEN_MESH", ports: [80] }, { gatewayId: "gw-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url)).toContain("/v1/projects/demo-project/locations/global/gateways?gatewayId=gw-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ type: "OPEN_MESH", ports: [80] });
  });

  test("cancelOperation posts to the colon-verb path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.cancelOperation("projects/demo-project/locations/global/operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url)).toBe(
      "https://networkservices.googleapis.com/v1/projects/demo-project/locations/global/operations/op-1:cancel"
    );
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy(`${PROJECT}/serviceLbPolicies/p1`, {
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    expect(String(calls[0]?.url)).toContain("options.requestedPolicyVersion=3");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { meshes: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listMeshes(PROJECT);
    expect(result).toEqual({ meshes: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a NetworkServicesError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Not found" } }));
    const client = makeClient(fetch);
    const err = await client.getTlsRoute(`${PROJECT}/tlsRoutes/missing`).catch((e: unknown) => e);
    expect(err instanceof NetworkServicesError).toBe(true);
    const apiError = err as NetworkServicesError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new NetworkServicesClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/demo-project");
    await client.listLocations("projects/demo-project");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters per segment and appends query strings", () => {
    const url = buildUrl(
      "https://networkservices.googleapis.com",
      "/v1/{name}/operations",
      { name: "projects/p 1/locations/global" },
      { pageSize: 5, pageToken: undefined }
    );
    expect(url).toBe("https://networkservices.googleapis.com/v1/projects/p%201/locations/global/operations?pageSize=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://networkservices.googleapis.com", "/v1/{name}", { name: "projects/../secrets" })
    ).toThrow();
  });

  test("rejects percent-encoded path parameters", () => {
    expect(() =>
      buildUrl("https://networkservices.googleapis.com", "/v1/{name}", { name: "projects/%2e%2e" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/meshes")).toThrow();
  });

  test("requires every templated path parameter", () => {
    expect(() => buildUrl("https://networkservices.googleapis.com", "/v1/{name}", {})).toThrow(
      "Missing required path parameter: name"
    );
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

  test("endpoint manifest is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("meshes_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { meshes: [{ name: "mesh-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("meshes_list", { parent: PROJECT }, client);
    expect(result).toEqual({ meshes: [{ name: "mesh-1" }] });
    expect(String(calls[0]?.url)).toBe(
      "https://networkservices.googleapis.com/v1/projects/demo-project/locations/global/meshes"
    );
  });

  test("tls_routes_patch handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-4" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "tls_routes_patch",
      { name: `${PROJECT}/tlsRoutes/r1`, updateMask: "description", body: { description: "patched" } },
      client
    );
    expect(result).toEqual({ name: "operations/op-4" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "patched" });
  });

  test("iam_permissions_test handler posts the permission list", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["networkservices.meshes.get"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "iam_permissions_test",
      { resource: `${PROJECT}/serviceLbPolicies/p1`, body: { permissions: ["networkservices.meshes.get"] } },
      client
    );
    expect(result).toEqual({ permissions: ["networkservices.meshes.get"] });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ permissions: ["networkservices.meshes.get"] });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("meshes_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PROJECT, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/../secrets" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PROJECT }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
