import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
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

const INSTANCE_NAME = "projects/acme/locations/us-central1/instances/demo";

describe("DataFusionClient", () => {
  test("listInstances issues a bearer-authenticated GET with pagination query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { instances: [{ name: INSTANCE_NAME }] }));
    const client = makeClient(fetch);
    const res = await client.listInstances("projects/acme/locations/us-central1", { pageSize: 10, filter: "state=ACTIVE" });
    expect(res.instances).toEqual([{ name: INSTANCE_NAME }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/instances?pageSize=10&filter=state%3DACTIVE"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createInstance sends the instance body as JSON with instanceId query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createInstance(
      "projects/acme/locations/us-central1",
      { type: "BASIC", displayName: "demo" },
      "demo"
    );
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ type: "BASIC", displayName: "demo" });
    expect(calls[0]?.url).toContain("instanceId=demo");
  });

  test("updateInstance interpolates the resource name and forwards the update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2" }));
    const client = makeClient(fetch);
    const op = await client.updateInstance(INSTANCE_NAME, { displayName: "renamed" }, "displayName");
    expect(op.name).toBe("operations/op-2");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`https://datafusion.googleapis.com/v1/${INSTANCE_NAME}?updateMask=displayName`);
  });

  test("cancelOperation posts to the colon-suffixed action path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.cancelOperation("projects/acme/locations/us-central1/operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/operations/op-1:cancel"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("restartInstance posts the restart request to the instance", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    const op = await client.restartInstance(INSTANCE_NAME);
    expect(op.name).toBe("operations/op-3");
    expect(calls[0]?.url).toBe(`https://datafusion.googleapis.com/v1/${INSTANCE_NAME}:restart`);
  });

  test("deleteOperation accepts an empty body and returns the parsed Empty message", async () => {
    const { fetch, calls } = mockTransport(() => new Response(JSON.stringify({}), { status: 200 }));
    const client = makeClient(fetch);
    const res = await client.deleteOperation("projects/acme/locations/us-central1/operations/op-1");
    expect(res).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getIamPolicy encodes the dotted query parameter name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/acme/locations/us-central1/instances/demo", 3);
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/instances/demo:getIamPolicy?options.requestedPolicyVersion=3"
    );
  });

  test("testIamPermissions posts the permission list and returns the granted subset", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["datafusion.instances.get"] }));
    const client = makeClient(fetch);
    const res = await client.testIamPermissions("projects/acme/locations/us-central1/instances/demo", {
      permissions: ["datafusion.instances.get", "datafusion.instances.delete"],
    });
    expect(res.permissions).toEqual(["datafusion.instances.get"]);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      permissions: ["datafusion.instances.get", "datafusion.instances.delete"],
    });
  });

  test("createDnsPeering posts the peering body with the peering id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "dnsPeerings/p1", domain: "example.com" }));
    const client = makeClient(fetch);
    const peering = await client.createDnsPeering(INSTANCE_NAME, { domain: "example.com" }, "p1");
    expect(peering.domain).toBe("example.com");
    expect(calls[0]?.url).toBe(`https://datafusion.googleapis.com/v1/${INSTANCE_NAME}/dnsPeerings?dnsPeeringId=p1`);
  });

  test("listAvailableVersions forwards latestPatchOnly", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { availableVersions: [{ versionNumber: "6.10.1" }] }));
    const client = makeClient(fetch);
    const res = await client.listAvailableVersions("projects/acme/locations/us-central1", { latestPatchOnly: true });
    expect(res.availableVersions?.[0]?.versionNumber).toBe("6.10.1");
    expect(calls[0]?.url).toBe(
      "https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/versions?latestPatchOnly=true"
    );
  });

  test("listLocations and listOperations target their collection paths", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(200, { locations: [{ locationId: "us-central1" }] })
        : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch);
    const locations = await client.listLocations("projects/acme");
    const operations = await client.listOperations("projects/acme/locations/us-central1");
    expect(locations.locations?.[0]?.locationId).toBe("us-central1");
    expect(operations.operations).toEqual([]);
    expect(calls[0]?.url).toBe("https://datafusion.googleapis.com/v1/projects/acme/locations");
    expect(calls[1]?.url).toBe("https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/operations");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { name: "operations/op-4" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const op = await client.getOperation("projects/acme/locations/us-central1/operations/op-4");
    expect(op.name).toBe("operations/op-4");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { name: "operations/op-5", done: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const op = await client.getOperation("projects/acme/locations/us-central1/operations/op-5");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DataFusionApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Instance not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client
      .getOperation("projects/acme/locations/us-central1/operations/missing")
      .catch((caught: unknown) => caught);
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
    await client.listLocations("projects/acme");
    await client.listLocations("projects/acme");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("preserves slash separated resource names and appends query strings", () => {
    const url = buildUrl(
      "https://datafusion.googleapis.com",
      "/v1/{name}/operations",
      { name: "projects/acme/locations/us-central1" },
      { pageSize: 5, pageToken: undefined }
    );
    expect(url).toBe("https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/operations?pageSize=5");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://datafusion.googleapis.com", "/v1/{name}", { name: "projects/../../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "projects/acme" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://datafusion.googleapis.com", "/v1/{parent}/instances")).toThrow(
      "Missing required path parameter: parent"
    );
  });

  test("percent-encodes query values so CR/LF cannot inject headers", () => {
    const url = buildUrl(
      "https://datafusion.googleapis.com",
      "/v1/{name}",
      { name: "projects/acme" },
      { q: "a\r\nX-Injected: 1" }
    );
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toContain("q=a%0D%0AX-Injected%3A+1");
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

  test("list_instances handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { instances: [{ name: INSTANCE_NAME }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_instances", { parent: "projects/acme/locations/us-central1" }, client);
    expect(result).toEqual({ instances: [{ name: INSTANCE_NAME }] });
    expect(calls[0]?.url).toBe("https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/instances");
  });

  test("create_instance handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-6" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_instance",
      { parent: "projects/acme/locations/us-central1", instanceId: "demo", body: { type: "ENTERPRISE" } },
      client
    );
    expect(result).toEqual({ name: "operations/op-6" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ type: "ENTERPRISE" });
  });

  test("get_operation handler interpolates the operation name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-7", done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_operation",
      { name: "projects/acme/locations/us-central1/operations/op-7" },
      client
    );
    expect(result).toEqual({ name: "operations/op-7", done: true });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://datafusion.googleapis.com/v1/projects/acme/locations/us-central1/operations/op-7");
  });

  test("set_iam_policy handler forwards a validated policy", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 1, etag: "abc" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      {
        resource: "projects/acme/locations/us-central1/instances/demo",
        body: { policy: { version: 1, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } },
      },
      client
    );
    expect(result).toEqual({ version: 1, etag: "abc" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { version: 1, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/acme", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/acme" }).success).toBe(true);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-datafusion-v1-openapi", "test"))).toBe(true);
  });
});
