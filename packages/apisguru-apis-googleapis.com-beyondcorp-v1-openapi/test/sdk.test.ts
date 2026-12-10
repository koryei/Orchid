import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BeyondCorpApiError, BeyondCorpClient, SDK_ENDPOINTS, buildUrl, encodePathValue } from "../src/client";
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
      body: typeof init?.body === "string" ? init.body : init?.body ? String(init.body) : undefined,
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
): BeyondCorpClient {
  return new BeyondCorpClient({
    baseUrl: "https://beyondcorp.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const CONNECTOR = "projects/p1/locations/global/appConnectors/c1";
const PARENT = "projects/p1/locations/global";

describe("BeyondCorpClient transport", () => {
  test("authenticates requests with a bearer token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [] }));
    const client = makeClient(fetch);
    const response = await client.listLocations(PARENT);
    expect(response.locations).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://beyondcorp.googleapis.com/v1/${PARENT}/locations`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("preserves multi-segment resource names in path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { instanceConfig: { sequenceNumber: "7" } }));
    const client = makeClient(fetch);
    const response = await client.resolveInstanceConfig(CONNECTOR);
    expect(response.instanceConfig?.sequenceNumber).toBe("7");
    expect(calls[0]?.url).toBe(
      `https://beyondcorp.googleapis.com/v1/projects/p1/locations/global/appConnectors/c1:resolveInstanceConfig`
    );
  });

  test("serialises a JSON body and forwards query parameters on PATCH", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const operation = await client.patchAppConnector(
      CONNECTOR,
      { displayName: "renamed" },
      { updateMask: "display_name", validateOnly: true }
    );
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "renamed" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${CONNECTOR}`);
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(url.searchParams.get("validateOnly")).toBe("true");
  });

  test("sends page tokens and filters as query parameters on list calls", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { appConnectors: [], nextPageToken: "next" }));
    const client = makeClient(fetch);
    const response = await client.listAppConnectors(PARENT, { pageSize: 25, pageToken: "abc", filter: "name:c1" });
    expect(response.nextPageToken).toBe("next");
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("filter")).toBe("name:c1");
  });

  test("tolerates an empty response body for operations that return Empty", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.cancelOperation("operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://beyondcorp.googleapis.com/v1/operations/op-1:cancel");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { appGateways: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const response = await client.listAppGateways(PARENT);
    expect(response.appGateways).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a BeyondCorpApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Not found" } }));
    const client = makeClient(fetch);
    const err = await client.getOperation("operations/missing").catch((e: unknown) => e);
    expect(err instanceof BeyondCorpApiError).toBe(true);
    const apiError = err as BeyondCorpApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Not found");
  });

  test("refreshes the bearer token through getToken before each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new BeyondCorpClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getIamPolicy(PARENT);
    await client.getIamPolicy(PARENT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl and path hardening", () => {
  test("encodes path parameters and appends defined query values only", () => {
    const url = buildUrl(
      "https://beyondcorp.googleapis.com",
      "/v1/{parent}/appConnectors",
      { parent: PARENT },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe(`https://beyondcorp.googleapis.com/v1/${PARENT}/appConnectors?pageSize=10`);
  });

  test("rejects path traversal segments", () => {
    expect(() => encodePathValue("projects/../../admin")).toThrow();
    expect(() => encodePathValue("projects/%2e%2e/admin")).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => encodePathValue("projects/p1\r\nX-Injected: 1")).toThrow();
  });

  test("rejects non-http protocols to prevent SSRF", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
  });

  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("https://beyondcorp.googleapis.com", "/v1/{name}/locations", {})).toThrow();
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

  test("list_app_connectors handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { appConnectors: [{ name: CONNECTOR }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_app_connectors", { parent: PARENT, pageSize: 5 }, client);
    expect(result).toEqual({ appConnectors: [{ name: CONNECTOR }] });
    expect(calls[0]?.url).toBe(`https://beyondcorp.googleapis.com/v1/${PARENT}/appConnectors?pageSize=5`);
  });

  test("create_app_gateway handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2", done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_app_gateway",
      { parent: PARENT, appGatewayId: "gw1", body: { displayName: "edge", type: "TCP_PROXY" } },
      client
    );
    expect(result).toEqual({ name: "operations/op-2", done: true });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "edge", type: "TCP_PROXY" });
    expect(new URL(String(calls[0]?.url)).searchParams.get("appGatewayId")).toBe("gw1");
  });

  test("set_iam_policy handler sends the policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "abc" }));
    const client = makeClient(fetch);
    const policy = await callMcpTool(
      "set_iam_policy",
      {
        resource: PARENT,
        body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } },
      },
      client
    );
    expect(policy).toEqual({ version: 3, etag: "abc" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_app_connectors");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, alt: "xml" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("report_app_connector_status handler posts the resource info", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "report_app_connector_status",
      { appConnector: CONNECTOR, body: { resourceInfo: { id: "r1", status: "HEALTHY" } } },
      client
    );
    expect(result).toEqual({ name: "operations/op-3" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://beyondcorp.googleapis.com/v1/${CONNECTOR}:reportStatus`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ resourceInfo: { id: "r1", status: "HEALTHY" } });
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package lives under the expected workspace directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-beyondcorp-v1-openapi", "test"))).toBe(true);
  });
});
