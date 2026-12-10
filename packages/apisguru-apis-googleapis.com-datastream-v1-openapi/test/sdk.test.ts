import { describe, expect, test } from "bun:test";
import { DatastreamApiError, DatastreamClient, SDK_ENDPOINTS, buildUrl, encodeResourceName } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): DatastreamClient {
  return new DatastreamClient({
    baseUrl: "https://datastream.googleapis.com",
    token: "test-token",
    apiKey: extra.apiKey,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const STREAM_NAME = "projects/p1/locations/us-central1/streams/s1";

describe("DatastreamClient", () => {
  test("listStreams issues an authenticated GET on the parent streams path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { streams: [{ name: STREAM_NAME }] }));
    const client = makeClient(fetch);
    const result = await client.listStreams("projects/p1/locations/us-central1", { pageSize: 10 });
    expect(result.streams).toEqual([{ name: STREAM_NAME }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://datastream.googleapis.com/v1/projects/p1/locations/us-central1/streams?pageSize=10"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("updateStream sends a JSON body with the update mask query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.updateStream(STREAM_NAME, { displayName: "renamed" }, { updateMask: "displayName" });
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      `https://datastream.googleapis.com/v1/${STREAM_NAME}?updateMask=displayName`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "renamed" });
  });

  test("deleteStream interpolates the resource name and forwards requestId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2", done: true }));
    const client = makeClient(fetch);
    const op = await client.deleteStream(STREAM_NAME, { requestId: "abc" });
    expect(op.done).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://datastream.googleapis.com/v1/${STREAM_NAME}?requestId=abc`);
  });

  test("cancelOperation posts an empty body and tolerates an empty response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.cancelOperation("projects/p1/locations/us-central1/operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://datastream.googleapis.com/v1/projects/p1/locations/us-central1/operations/op-1:cancel"
    );
  });

  test("startBackfillJob posts to the object custom method", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { object: { name: `${STREAM_NAME}/objects/o1` } })
    );
    const client = makeClient(fetch);
    const result = await client.startBackfillJob(`${STREAM_NAME}/objects/o1`);
    expect(result.object?.name).toBe(`${STREAM_NAME}/objects/o1`);
    expect(calls[0]?.url).toBe(
      `https://datastream.googleapis.com/v1/${STREAM_NAME}/objects/o1:startBackfillJob`
    );
  });

  test("fetchStaticIps appends pagination query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { staticIps: ["10.0.0.1"] }));
    const client = makeClient(fetch);
    const result = await client.fetchStaticIps("projects/p1/locations/us-central1", { pageSize: 5 });
    expect(result.staticIps).toEqual(["10.0.0.1"]);
    expect(calls[0]?.url).toBe(
      "https://datastream.googleapis.com/v1/projects/p1/locations/us-central1:fetchStaticIps?pageSize=5"
    );
  });

  test("adds the configured API key as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [] }));
    const client = makeClient(fetch, { apiKey: "k-123" });
    await client.listLocations("projects/p1");
    expect(calls[0]?.url).toBe("https://datastream.googleapis.com/v1/projects/p1/locations?key=k-123");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { routes: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listRoutes("projects/p1/locations/us-central1/privateConnections/pc1");
    expect(result.routes).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DatastreamApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Stream not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getStreamObject(STREAM_NAME).catch((failure: unknown) => failure);
    expect(err instanceof DatastreamApiError).toBe(true);
    const apiError = err as DatastreamApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Stream not found");
  });

  test("refreshes the access token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DatastreamClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listOperations("projects/p1/locations/us-central1");
    await client.listOperations("projects/p1/locations/us-central1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes each resource-name segment and appends query strings", () => {
    const url = buildUrl(
      "https://datastream.googleapis.com",
      "/v1/{parent}/streams",
      { parent: "projects/p 1/locations/us-central1" },
      { pageSize: 5, pageToken: undefined }
    );
    expect(url).toBe("https://datastream.googleapis.com/v1/projects/p%201/locations/us-central1/streams?pageSize=5");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://datastream.googleapis.com", "/v1/{name}", { name: "projects/../admin" })).toThrow();
    expect(() => encodeResourceName("projects/./streams")).toThrow();
  });

  test("rejects non-http protocols and backslashes", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
    expect(() => encodeResourceName("projects\\p1")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://datastream.googleapis.com", "/v1/{name}/locations")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("keeps CRLF payloads out of the raw URL", () => {
    const url = buildUrl("https://datastream.googleapis.com", "/v1/{name}", { name: "p1" }, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toContain("X-Injected%3A+1");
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

  test("list_streams handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { streams: [{ name: STREAM_NAME }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_streams", { parent: "projects/p1/locations/us-central1" }, client);
    expect(result).toEqual({ streams: [{ name: STREAM_NAME }] });
    expect(calls[0]?.url).toBe(
      "https://datastream.googleapis.com/v1/projects/p1/locations/us-central1/streams"
    );
  });

  test("create_stream handler validates and forwards path, query and body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_stream",
      {
        parent: "projects/p1/locations/us-central1",
        streamId: "s1",
        body: { displayName: "new stream", state: "PAUSED" },
      },
      client
    );
    expect(result).toEqual({ name: "operations/op-3" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://datastream.googleapis.com/v1/projects/p1/locations/us-central1/streams?streamId=s1"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "new stream", state: "PAUSED" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_stream_object");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: STREAM_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: STREAM_NAME }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("discover_connection_profile posts the discovery request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { mysqlRdbms: { mysqlDatabases: [] } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "discover_connection_profile",
      {
        parent: "projects/p1/locations/us-central1",
        body: { connectionProfileName: "cp1", fullHierarchy: true },
      },
      client
    );
    expect(result).toEqual({ mysqlRdbms: { mysqlDatabases: [] } });
    expect(calls[0]?.url).toBe(
      "https://datastream.googleapis.com/v1/projects/p1/locations/us-central1/connectionProfiles:discover"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ connectionProfileName: "cp1", fullHierarchy: true });
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.startsWith("datastream.")).toBe(true);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
