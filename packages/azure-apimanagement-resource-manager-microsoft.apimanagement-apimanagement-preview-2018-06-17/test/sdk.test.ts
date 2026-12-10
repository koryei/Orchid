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

const basePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const regionPayload = {
  count: 1,
  nextLink: "",
  value: [{ isDeleted: false, isMasterRegion: true, name: "West US" }],
};

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path.endsWith("/regions")).toBe(true);
  });

  it("lists regions with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() => json(regionPayload));
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Region_ListByService({ path: basePath });
    expect(response.status).toBe(200);
    const data = response.data as typeof regionPayload;
    expect(data.count).toBe(1);
    expect(data.value[0]?.name).toBe("West US");
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/regions"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("percent-encodes path parameter values and forwards extra query params", async () => {
    const { fetch, requests } = mockFetch(() => json(regionPayload));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    await client.Region_ListByService({
      path: { subscriptionId: "sub/id", resourceGroupName: "rg 1", serviceName: "apim-1" },
      query: { "$top": 5 },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2Fid/resourceGroups/rg%201/");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("Region_ListByService", {
        path: { subscriptionId: "s", resourceGroupName: "r", serviceName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "serviceName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json(regionPayload);
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Region_ListByService({ path: basePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Region_ListByService({ path: basePath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.Region_ListByService({ path: basePath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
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
    await expect(client.Region_ListByService({ path: basePath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json(regionPayload));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.Region_ListByService({ path: basePath }),
      client.Region_ListByService({ path: basePath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });

  it("returns raw text for non-JSON responses", async () => {
    const { fetch } = mockFetch(() => new Response("plain-body", { status: 200 }));
    const client = createClient({ fetch });
    const response = await client.Region_ListByService({ path: basePath });
    expect(response.text).toBe("plain-body");
    expect(response.data).toBe("plain-body");
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: basePath }).success).toBe(true);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json(regionPayload));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("apimanagement_region_list_by_service", {
      path: basePath,
      query: { apiVersion: "2018-06-01-preview" },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/service/apim-1/regions")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const listTool = MCP_TOOLS[0];
    expect(listTool).toBeDefined();
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
    await expect(
      listTool?.handler({ path: { ...basePath, subscriptionId: "" } })
    ).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("apimanagement_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
