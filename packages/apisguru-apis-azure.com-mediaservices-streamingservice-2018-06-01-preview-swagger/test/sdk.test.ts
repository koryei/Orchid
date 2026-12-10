import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const accountPath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-media",
  accountName: "media-account",
};

const liveEventPath = { ...accountPath, liveEventName: "myLiveEvent1" };

describe("SDK client", () => {
  it("exposes an endpoint manifest covering every spec operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    const methods = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
  });

  it("lists live events with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ name: "myLiveEvent1" }], "@odata.count": 1 })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.LiveEvents_List({ path: accountPath });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-media/providers/Microsoft.Media/mediaservices/media-account/liveEvents"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.size).toBe(1);
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("LiveEvents_Get", {
        path: { ...accountPath, liveEventName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "liveEventName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ name: "myLiveEvent1", resourceState: "Running" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.LiveEvents_Get({ path: liveEventPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.LiveEvents_Delete({ path: liveEventPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.StreamingEndpoints_Get({
      path: { ...accountPath, streamingEndpointName: "default" },
    });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies and conditional headers for updates", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    const response = await client.LiveEvents_Update({
      path: liveEventPath,
      headers: { "If-Match": "*" },
      body: { properties: { description: "updated" } },
    });
    expect(response.status).toBe(200);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.LiveEvents_Reset({ path: liveEventPath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.LiveEvents_Start({ path: liveEventPath }),
      client.LiveEvents_Stop({ path: liveEventPath, body: { removeOutputsOnStop: true } }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool(
      "mediaservices_streaming_endpoints_list",
      { path: accountPath, query: { apiVersion: "2018-06-01-preview" } }
    );
    expect(response.status).toBe(200);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    const url = new URL(request?.url ?? "");
    expect(url.pathname.endsWith("/streamingEndpoints")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("forwards operation-scoped path parameters and query flags", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "myLiveEvent1" }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("mediaservices_live_events_create", {
      path: liveEventPath,
      query: { autoStart: true },
      body: { properties: { input: { streamingProtocol: "RTMP" } } },
    });
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    const url = new URL(request?.url ?? "");
    expect(url.pathname.endsWith("/liveEvents/myLiveEvent1")).toBe(true);
    expect(url.searchParams.get("autoStart")).toBe("true");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      properties: { input: { streamingProtocol: "RTMP" } },
    });
  });

  it("requires a body for scale operations", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const scaleTool = MCP_TOOLS.find((tool) => tool.operationId === "StreamingEndpoints_Scale");
    expect(scaleTool).toBeDefined();
    await expect(
      scaleTool?.handler({ path: { ...accountPath, streamingEndpointName: "default" } })
    ).rejects.toThrow();
    const response = await server.callTool("mediaservices_streaming_endpoints_scale", {
      path: { ...accountPath, streamingEndpointName: "default" },
      body: { scaleUnit: 3 },
    });
    expect(response.status).toBe(202);
    expect(requests[0]?.method).toBe("POST");
    expect(new URL(requests[0]?.url ?? "").pathname.endsWith("/streamingEndpoints/default/scale")).toBe(
      true
    );
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "LiveEvents_List");
    expect(listTool).toBeDefined();
    await expect(
      listTool?.handler({ path: accountPath, unexpected: true })
    ).rejects.toThrow();
    await expect(
      listTool?.handler({ path: accountPath, query: { autoStart: true } })
    ).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("mediaservices_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
    expect(new Set(listed.map((tool) => tool.name)).size).toBe(listed.length);
  });
});
