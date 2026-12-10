import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, VpcAccessApiError, VpcAccessClient, buildUrl } from "../src/client";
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
): VpcAccessClient {
  return new VpcAccessClient({
    baseUrl: "https://vpcaccess.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const CONNECTOR = { name: "projects/p/locations/us-central1/connectors/c1", network: "default" };

describe("VpcAccessClient", () => {
  test("listConnectors issues a bearer-authenticated GET with paging query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connectors: [CONNECTOR] }));
    const client = makeClient(fetch);
    const res = await client.listConnectors("projects/p/locations/us-central1", { pageSize: 5, pageToken: "tok" });
    expect(res.connectors).toEqual([CONNECTOR]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://vpcaccess.googleapis.com/v1/projects/p/locations/us-central1/connectors?pageSize=5&pageToken=tok"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createConnector sends a JSON body and returns the operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createConnector(
      "projects/p/locations/us-central1",
      { network: "default", ipCidrRange: "10.132.0.0/28" },
      { connectorId: "c1" }
    );
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://vpcaccess.googleapis.com/v1/projects/p/locations/us-central1/connectors?connectorId=c1"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ network: "default", ipCidrRange: "10.132.0.0/28" });
  });

  test("updateConnector interpolates the resource name and forwards updateMask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2" }));
    const client = makeClient(fetch);
    await client.updateConnector("projects/p/locations/us-central1/connectors/c1", CONNECTOR, {
      updateMask: "network",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://vpcaccess.googleapis.com/v1/projects/p/locations/us-central1/connectors/c1?updateMask=network"
    );
  });

  test("deleteConnector accepts an operation response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3", done: true }));
    const client = makeClient(fetch);
    const op = await client.deleteConnector("projects/p/locations/us-central1/connectors/c1");
    expect(op.done).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://vpcaccess.googleapis.com/v1/projects/p/locations/us-central1/connectors/c1");
  });

  test("getOperation tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.getOperation("projects/p/locations/l/operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://vpcaccess.googleapis.com/v1/projects/p/locations/l/operations/op-1");
  });

  test("listOperations passes the standard filter parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [] }));
    const client = makeClient(fetch);
    await client.listOperations("projects/p/locations/l", { filter: "done=true", pageSize: 10 });
    expect(calls[0]?.url).toBe(
      "https://vpcaccess.googleapis.com/v1/projects/p/locations/l/operations?filter=done%3Dtrue&pageSize=10"
    );
  });

  test("listLocations forwards the Google system parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [] }));
    const client = makeClient(fetch);
    await client.listLocations("projects/p", { filter: "displayName=tokyo", alt: "json", prettyPrint: false });
    expect(calls[0]?.url).toBe(
      "https://vpcaccess.googleapis.com/v1/projects/p/locations?filter=displayName%3Dtokyo&alt=json&prettyPrint=false"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { connectors: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listConnectors("projects/p/locations/l");
    expect(res.connectors).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VpcAccessApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Connector not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.deleteConnector("projects/p/locations/l/connectors/missing").catch((e: unknown) => e);
    expect(err instanceof VpcAccessApiError).toBe(true);
    const apiError = err as VpcAccessApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Connector not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new VpcAccessClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOperation("projects/p/locations/l/operations/a");
    await client.getOperation("projects/p/locations/l/operations/b");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends query strings", () => {
    const url = buildUrl(
      "https://vpcaccess.googleapis.com",
      "/v1/{parent}/connectors",
      { parent: "projects/a b/locations/us-central1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe(
      "https://vpcaccess.googleapis.com/v1/projects/a%20b/locations/us-central1/connectors?pageSize=10"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://vpcaccess.googleapis.com", "/v1/{name}", { name: "projects/../admin" })).toThrow();
    expect(() => buildUrl("https://vpcaccess.googleapis.com", "/v1/{name}", { name: "projects//locations" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "a/b" })).toThrow();
  });

  test("rejects CRLF header injection through path parameters", () => {
    expect(() => buildUrl("https://vpcaccess.googleapis.com", "/v1/{name}", { name: "a\r\nX-Injected: 1" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://vpcaccess.googleapis.com", "/v1/{name}")).toThrow();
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

  test("list_connectors handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connectors: [CONNECTOR] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_connectors", { parent: "projects/p/locations/us-central1" }, client);
    expect(result).toEqual({ connectors: [CONNECTOR] });
    expect(calls[0]?.url).toBe("https://vpcaccess.googleapis.com/v1/projects/p/locations/us-central1/connectors");
  });

  test("create_connector handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_connector",
      { parent: "projects/p/locations/l", connectorId: "c9", body: { network: "default", minThroughput: 200 } },
      client
    );
    expect(result).toEqual({ name: "operations/op-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ network: "default", minThroughput: 200 });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p/locations/l/operations/o", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/../etc" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p/locations/l/operations/o" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("list_locations handler forwards filters and is authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [{ locationId: "us-central1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_locations", { name: "projects/p", filter: "displayName=tokyo" }, client);
    expect(result).toEqual({ locations: [{ locationId: "us-central1" }] });
    expect(calls[0]?.url).toBe("https://vpcaccess.googleapis.com/v1/projects/p/locations?filter=displayName%3Dtokyo");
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

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-vpcaccess-v1-openapi", "test"))).toBe(true);
  });
});
