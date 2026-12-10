import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BgpServiceCommunityListResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "subid";
const LIST_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/bgpServiceCommunities`;

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

const samplePage: BgpServiceCommunityListResult = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/bgpServiceCommunities/skype`,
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
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BgpServiceCommunities_List");
  });
});

describe("OrchidClient", () => {
  test("lists service communities against the documented path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.listBgpServiceCommunities();
    expect(result).toEqual(samplePage);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(LIST_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and honours per-call overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = createClient({ fetch, accessToken: "token-123", subscriptionId: "default-sub" });
    await client.listBgpServiceCommunities({ subscriptionId: "other-sub", apiVersion: "2020-01-01" });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/subscriptions/other-sub/providers/Microsoft.Network/bgpServiceCommunities");
    expect(url?.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("requires a subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch });
    await expect(client.listBgpServiceCommunities()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("rejects path-traversal subscription ids", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch });
    await expect(client.listBgpServiceCommunities({ subscriptionId: "../admin" })).rejects.toThrow(
      "Invalid subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(samplePage)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBgpServiceCommunities()).resolves.toEqual(samplePage);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBgpServiceCommunities().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.listBgpServiceCommunities()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listBgpServiceCommunities()).rejects.toThrow("Malformed JSON response");
  });

  test("follows nextLink paging and flattens results", async () => {
    const nextLink = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/bgpServiceCommunities?page=2`;
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "exchange" }] })
        : json({ value: [{ name: "skype" }], nextLink })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const all = await client.listAllBgpServiceCommunities();
    expect(all.map((entry) => entry.name)).toEqual(["skype", "exchange"]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url.searchParams.get("page")).toBe("2");
  });

  test("shares one token refresh across concurrent calls", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      getAccessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.listBgpServiceCommunities(), client.listBgpServiceCommunities()]);
    expect(refreshes).toBe(1);
  });

  test("refreshes the token once after a 401", async () => {
    let tokenCalls = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json(samplePage)
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      getAccessToken: () => {
        tokenCalls += 1;
        return `token-${tokenCalls}`;
      },
      maxRetries: 0,
    });
    await expect(client.listBgpServiceCommunities()).resolves.toEqual(samplePage);
    expect(tokenCalls).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listBgpServiceCommunities({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paging links", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("https://evil.example/steal")).toThrow("SSRF blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.listBgpServiceCommunities()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes tools for 100% of OpenAPI operations with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`.replace(
        /^/,
        "GET "
      ),
      `/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`.replace(
        /^/,
        "GET "
      ),
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(samplePage);
    expect(calls[0]?.url.pathname).toBe(LIST_PATH);
  });

  test("list_all handler flattens pages", async () => {
    const { fetch } = mockFetch(() => json(samplePage));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list_all");
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({ maxPages: 1 });
    const parsed = JSON.parse(result.content[0]?.text ?? "[]") as readonly { name?: string }[];
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.name).toBe("skype");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("bgp_service_communities_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bgp_service_communities_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(samplePage)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
