import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOL_NAMES,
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

const servicePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK client", () => {
  it("exposes the full apisByTags endpoint manifest", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags",
      operationId: "Api_ListByTags",
    });
  });

  it("lists apis by tags with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ id: "/apis/echo", name: "echo" }], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Api_ListByTags({
      path: servicePath,
      query: { "$filter": "name eq 'echo'", "$top": 5, includeNotTaggedApis: true },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apisByTags"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'echo'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedApis")).toBe("true");
  });

  it("encodes path parameters and rejects a call with a missing one", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.Api_ListByTags({
      path: { subscriptionId: "sub/id", resourceGroupName: "rg one", serviceName: "apim" },
    });
    expect(new URL(requests[0]?.url ?? "").pathname).toContain(
      "/subscriptions/sub%2Fid/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/apim/apisByTags"
    );
    await expect(
      client.call("Api_ListByTags", {
        path: { subscriptionId: "s", resourceGroupName: "r", serviceName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "serviceName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ value: [] });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Api_ListByTags({ path: servicePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Api_ListByTags({ path: servicePath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "NotFound" } }, 404, { "retry-after": "3" })
    );
    const client = createClient({ fetch });
    const failure = client.Api_ListByTags({ path: servicePath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: 3 });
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
    await expect(client.Api_ListByTags({ path: servicePath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.Api_ListByTags({ path: servicePath }),
      client.Api_ListByTags({ path: servicePath }),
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
    expect(MCP_TOOL_NAMES).toEqual(["apimanagement_api_list_by_tags"]);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe(SDK_ENDPOINTS[0]?.path ?? "");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: servicePath }).success).toBe(true);
    }
  });

  it("invokes the tool handler through the SDK client with mapped query params", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("apimanagement_api_list_by_tags", {
      path: servicePath,
      query: { filter: "displayName eq 'x'", top: 3, skip: 0, includeNotTaggedApis: false },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/service/apim-1/apisByTags")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("includeNotTaggedApis")).toBe("false");
  });

  it("forwards an explicit api version override", async () => {
    const { fetch, requests } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_api_list_by_tags", {
      path: servicePath,
      query: { apiVersion: "2021-08-01" },
    });
    expect(new URL(requests[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-08-01");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    await expect(
      tool?.handler({ path: servicePath, query: { includeNotTaggedApis: "yes" } })
    ).rejects.toThrow();
    await expect(tool?.handler({ path: servicePath, unexpected: true })).rejects.toThrow();
    await expect(
      tool?.handler({ path: { ...servicePath, serviceName: "" } })
    ).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name).toBe("apimanagement_api_list_by_tags");
    expect(listed[0]?.description).toContain("Api_ListByTags");
    expect(listed.every((tool) => tool.inputSchema.safeParse({ path: {} }).success === false)).toBe(
      true
    );
  });
});
