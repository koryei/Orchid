import { describe, expect, test } from "bun:test";
import { DataFusionApiError, DataFusionClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): DataFusionClient {
  return new DataFusionClient({
    baseUrl: "https://datafusion.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const PROJECT = "projects/demo/locations/us-central1";

describe("DataFusionClient", () => {
  test("listInstances issues a bearer-authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { instances: [{ name: `${PROJECT}/instances/a` }] }));
    const client = makeClient(fetch);
    const res = await client.listInstances(PROJECT, { pageSize: 10, filter: "state=RUNNING" });
    expect(res.instances).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances?pageSize=10&filter=state%3DRUNNING"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createInstance sends a JSON body and returns the operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createInstance(PROJECT, { displayName: "fusion", type: "BASIC" }, { instanceId: "fusion" });
    expect(op.name).toBe("operations/create-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances?instanceId=fusion"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "fusion", type: "BASIC" });
  });

  test("updateInstance sends PATCH with an update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/patch-1" }));
    const client = makeClient(fetch);
    await client.updateInstance(`${PROJECT}/instances/fusion`, { labels: { env: "dev" } }, { updateMask: "labels" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances/fusion?updateMask=labels"
    );
  });

  test("restartInstance and upgradeInstance post to the custom verbs", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1" }));
    const client = makeClient(fetch);
    await client.restartInstance(`${PROJECT}/instances/fusion`);
    await client.upgradeInstance(`${PROJECT}/instances/fusion`);
    expect(calls[0]?.url).toBe("https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances/fusion:restart");
    expect(calls[1]?.url).toBe("https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances/fusion:upgrade");
    expect(calls[0]?.method).toBe("POST");
  });

  test("deleteOperation tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteOperation(`${PROJECT}/operations/op-1`)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("cancelOperation forwards the request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.cancelOperation(`${PROJECT}/operations/op-1`, { requestId: "req-7" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ requestId: "req-7" });
  });

  test("setIamPolicy and testIamPermissions target the resource verbs", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { version: 3, etag: "abc" }) : jsonResponse(200, { permissions: ["datafusion.instances.get"] })
    );
    const client = makeClient(fetch);
    const namespace = `${PROJECT}/instances/fusion/namespaces/ns1`;
    const policy = await client.setIamPolicy(namespace, { policy: { version: 3, bindings: [{ role: "roles/viewer" }] } });
    expect(policy.etag).toBe("abc");
    const perms = await client.testIamPermissions(namespace, { permissions: ["datafusion.instances.get"] });
    expect(perms.permissions).toEqual(["datafusion.instances.get"]);
    expect(calls[0]?.url).toBe(`https://datafusion.googleapis.com/v1beta1/${namespace}:setIamPolicy`);
    expect(calls[1]?.url).toBe(`https://datafusion.googleapis.com/v1beta1/${namespace}:testIamPermissions`);
  });

  test("getIamPolicy maps the requested policy version into the dotted query name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 1 }));
    const client = makeClient(fetch);
    await client.getIamPolicy(`${PROJECT}/instances/fusion/namespaces/ns1`, { "options.requestedPolicyVersion": 3 });
    expect(calls[0]?.url).toBe(
      `https://datafusion.googleapis.com/v1beta1/${PROJECT}/instances/fusion/namespaces/ns1:getIamPolicy?options.requestedPolicyVersion=3`
    );
  });

  test("listDnsPeerings and createDnsPeering hit the dnsPeerings collection", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, { dnsPeerings: [] }) : jsonResponse(200, { name: "peering-1" })
    );
    const client = makeClient(fetch);
    await client.listDnsPeerings(`${PROJECT}/instances/fusion`, { pageSize: 5 });
    await client.createDnsPeering(`${PROJECT}/instances/fusion`, { domain: "example.internal" }, { dnsPeeringId: "p1" });
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances/fusion/dnsPeerings?pageSize=5"
    );
    expect(calls[1]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances/fusion/dnsPeerings?dnsPeeringId=p1"
    );
  });

  test("listAvailableVersions passes the latestPatchOnly flag", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { availableVersions: [{ versionNumber: "6.9.0" }] }));
    const client = makeClient(fetch);
    const res = await client.listAvailableVersions(PROJECT, { latestPatchOnly: true });
    expect(res.availableVersions?.[0]?.versionNumber).toBe("6.9.0");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/versions?latestPatchOnly=true"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { locations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listLocations(PROJECT);
    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const res = await client.listOperations(PROJECT);
    expect(res.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DataFusionApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Instance not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getOperation(`${PROJECT}/operations/missing`).catch((e: unknown) => e);
    expect(err instanceof DataFusionApiError).toBe(true);
    const apiError = err as DataFusionApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Instance not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DataFusionClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOperation(`${PROJECT}/operations/op-1`);
    await client.getOperation(`${PROJECT}/operations/op-1`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("falls back to the key query parameter when no bearer token exists", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [] }));
    const client = new DataFusionClient({ fetch, maxRetries: 0, apiKey: "api-key-1" });
    await client.listLocations(PROJECT);
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/locations?key=api-key-1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends query strings", () => {
    const url = buildUrl("https://datafusion.googleapis.com", "/v1beta1/{name}", { name: "projects/a b/x" }, { pageSize: 5, pageToken: undefined });
    expect(url).toBe("https://datafusion.googleapis.com/v1beta1/projects/a%20b/x?pageSize=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://datafusion.googleapis.com", "/v1beta1/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/{name}", { name: "x" })).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => buildUrl("https://datafusion.googleapis.com", "/v1beta1/{name}", { name: "a\r\nX: 1" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://datafusion.googleapis.com", "/v1beta1/{name}", {})).toThrow();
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

  test("list_instances handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { instances: [{ name: "inst-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_instances", { parent: PROJECT, pageSize: 2 }, client);
    expect(result).toEqual({ instances: [{ name: "inst-1" }] });
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/instances?pageSize=2"
    );
  });

  test("create_instance handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create-9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_instance",
      { parent: PROJECT, instanceId: "fusion", body: { displayName: "fusion", type: "ENTERPRISE" } },
      client
    );
    expect(result).toEqual({ name: "operations/create-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "fusion", type: "ENTERPRISE" });
  });

  test("set_iam_policy handler forwards the policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3 }));
    const client = makeClient(fetch);
    const resource = `${PROJECT}/instances/fusion/namespaces/ns1`;
    await callMcpTool(
      "set_iam_policy",
      { resource, body: { policy: { version: 3, bindings: [{ role: "roles/editor", members: ["user:a@example.com"] }] } } },
      client
    );
    expect(calls[0]?.url).toBe(`https://datafusion.googleapis.com/v1beta1/${resource}:setIamPolicy`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/editor", members: ["user:a@example.com"] }] },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_instances");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PROJECT, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PROJECT }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("get_operation handler is authenticated and parameterised", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "op-1", done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_operation", { name: `${PROJECT}/operations/op-1` }, client);
    expect(result).toEqual({ name: "op-1", done: true });
    expect(calls[0]?.url).toBe("https://datafusion.googleapis.com/v1beta1/projects/demo/locations/us-central1/operations/op-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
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

  test("covers every Data Fusion OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(keys.has("GET /v1beta1/{name}/locations")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/instances")).toBe(true);
    expect(keys.has("POST /v1beta1/{resource}:testIamPermissions")).toBe(true);
  });
});
