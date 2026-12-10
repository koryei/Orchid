import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PAGE_ONE = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities/skype",
      name: "skype",
      type: "Microsoft.Network/bgpServiceCommunities",
      properties: {
        serviceName: "skype",
        bgpCommunities: [
          {
            communityName: "Skype For Business Online",
            communityPrefixes: ["13.67.56.225/32"],
            communityValue: "12076:5030",
            isAuthorizedToUse: true,
            serviceGroup: "O365",
            serviceSupportedRegion: "Global",
          },
        ],
      },
    },
  ],
  nextLink:
    "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities?api-version=2019-07-01&$skiptoken=page2",
};

const PAGE_TWO = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities/exchange",
      name: "exchange",
      properties: { serviceName: "exchange", bgpCommunities: [] },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BgpServiceCommunities_List");
    expect(API_VERSION).toBe("2019-07-01");
  });
});

describe("OrchidClient", () => {
  test("bgpServiceCommunitiesList hits the spec path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE_ONE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    expect(result.value?.[0]?.properties?.serviceName).toBe("skype");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("forwards apiVersion, skipToken and encodes the subscriptionId path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.bgpServiceCommunitiesList({
      subscriptionId: "sub/../id",
      apiVersion: "2020-01-01",
      skipToken: "abc",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2F..%2Fid/providers/Microsoft.Network/bgpServiceCommunities"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("$skiptoken")).toBe("abc");
  });

  test("resolves bearer tokens from an async provider per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("bgpServiceCommunitiesListAll follows nextLink across pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? PAGE_ONE : PAGE_TWO));
    const client = new OrchidClient({ fetch });
    const all = await client.bgpServiceCommunitiesListAll({ subscriptionId: "subid" });
    expect(all.map((entry) => entry.name)).toEqual(["skype", "exchange"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.bgpServiceCommunitiesList({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.bgpServiceCommunitiesList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("SSRF blocked");
  });

  test("rejects empty subscriptionId and CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "" })).rejects.toThrow(
      "Path parameter must not be empty"
    );
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injected.bgpServiceCommunitiesList({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "subid" }).success).toBe(true);
    }
  });

  test("list handler executes the SDK call and serializes the payload", async () => {
    const { fetch } = mockFetch(() => json(PAGE_TWO));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(PAGE_TWO);
  });

  test("handler follows nextLink when followNextLink is requested", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? PAGE_ONE : PAGE_TWO));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("bgp_service_communities_list", {
      subscriptionId: "subid",
      followNextLink: true,
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "[]") as { name?: string }[];
    expect(parsed.map((entry) => entry.name)).toEqual(["skype", "exchange"]);
    expect(calls).toHaveLength(2);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bgp_service_communities_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bgp_service_communities_list", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-network-servicecommunity-2019-07-01-swagger");
  });
});
