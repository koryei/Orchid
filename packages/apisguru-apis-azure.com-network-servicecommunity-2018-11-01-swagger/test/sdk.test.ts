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

const COMMUNITIES: BgpServiceCommunityListResult = {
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
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BgpServiceCommunities_List");
  });
});

describe("OrchidClient", () => {
  test("bgpServiceCommunitiesList hits the communities path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    const client = new OrchidClient({ fetch });
    const result = await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    expect(result).toEqual(COMMUNITIES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes the subscriptionId path segment and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    const client = createClient({ fetch });
    await client.bgpServiceCommunitiesList({ subscriptionId: "sub id/../x", apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id%2F..%2Fx/providers/Microsoft.Network/bgpServiceCommunities"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("follows nextLink paging across all pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "skype" }], nextLink: "https://management.azure.com/next?page=2" })
        : json({ value: [{ name: "exchange" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.bgpServiceCommunitiesListAll({ subscriptionId: "subid" });
    expect(all.map((entry) => entry.name)).toEqual(["skype", "exchange"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COMMUNITIES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).resolves.toEqual(
      COMMUNITIES
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.bgpServiceCommunitiesList({ subscriptionId: "subid" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 400"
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

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.bgpServiceCommunitiesList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(crlf.bgpServiceCommunitiesList({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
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
});

describe("MCP server", () => {
  test("exposes tools covering the OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities"
    );
    for (const tool of MCP_TOOLS) {
      expect(tool.operationId).toBe("BgpServiceCommunities_List");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COMMUNITIES));
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bgp_service_communities_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("bgp_service_communities_list", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_all follows paging and unknown tools error", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "skype" }], nextLink: "https://management.azure.com/next?page=2" })
        : json({ value: [{ name: "exchange" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const all = await server.callTool("bgp_service_communities_list_all", { subscriptionId: "subid" });
    expect(all.isError).toBeUndefined();
    expect(JSON.parse(all.content[0]?.text ?? "[]")).toEqual([{ name: "skype" }, { name: "exchange" }]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
