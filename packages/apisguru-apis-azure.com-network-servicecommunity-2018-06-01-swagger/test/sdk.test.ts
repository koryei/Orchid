import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureServiceCommunityClient,
  SDK_ENDPOINTS,
  createClient,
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
): AzureServiceCommunityClient {
  return new AzureServiceCommunityClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";

const sampleCommunityList = {
  value: [
    {
      id: `/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities/skype`,
      name: "skype",
      type: "Microsoft.Network/bgpServiceCommunities",
      properties: {
        serviceName: "skype",
        bgpCommunities: [
          {
            communityName: "Skype For Business Online",
            communityPrefixes: ["13.67.56.225/32", "13.67.186.105/32"],
            communityValue: "12076:5030",
            isAuthorizedToUse: true,
            serviceGroup: "O365",
            serviceSupportedRegion: "Global",
          },
        ],
      },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

describe("AzureServiceCommunityClient", () => {
  test("listBgpServiceCommunities issues a bearer-authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleCommunityList));
    const client = makeClient(fetch);
    const result = await client.listBgpServiceCommunities(SUB_ID);

    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.name).toBe("skype");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities?api-version=2018-06-01`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listBgpServiceCommunities honours a per-call api-version override", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listBgpServiceCommunities(SUB_ID, { apiVersion: "2019-02-01" });
    expect(calls[0]?.url).toContain("api-version=2019-02-01");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, sampleCommunityList)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listBgpServiceCommunities(SUB_ID);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listBgpServiceCommunities(SUB_ID);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "NotFound", message: "Resource not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.listBgpServiceCommunities(SUB_ID).catch((caught: unknown) => caught);
    expect(err instanceof ApiError).toBe(true);
    const apiError = err as ApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Resource not found");
  });

  test("tolerates an empty 204 response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.listBgpServiceCommunities(SUB_ID)).resolves.toBeUndefined();
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new AzureServiceCommunityClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listBgpServiceCommunities(SUB_ID);
    await client.listBgpServiceCommunities(SUB_ID);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const client = new AzureServiceCommunityClient();
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
      { subscriptionId: "sub 1" },
      { "api-version": "2018-06-01", filter: undefined }
    );
    expect(url.toString()).toBe(
      "https://management.azure.com/subscriptions/sub%201/providers/Microsoft.Network/bgpServiceCommunities?api-version=2018-06-01"
    );
  });

  test("rejects path traversal attempts", () => {
    const client = new AzureServiceCommunityClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    const client = new AzureServiceCommunityClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new AzureServiceCommunityClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "abc" })).toThrow();
  });

  test("createClient mirrors the constructor", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    expect(client).toBeInstanceOf(AzureServiceCommunityClient);
    expect(client.baseUrl).toBe("https://example.test");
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

  test("list_bgp_service_communities handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleCommunityList));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_bgp_service_communities", { subscriptionId: SUB_ID }, client);
    expect(result).toEqual(sampleCommunityList);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities?api-version=2018-06-01`
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_bgp_service_communities");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB_ID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB_ID, apiVersion: "not-a-version" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB_ID }).success).toBe(true);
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
});
