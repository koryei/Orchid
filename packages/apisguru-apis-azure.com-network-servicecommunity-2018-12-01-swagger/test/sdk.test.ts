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

const COMMUNITY = {
  communityName: "Skype For Business Online",
  communityPrefixes: ["13.67.56.225/32", "13.67.186.105/32"],
  communityValue: "12076:5030",
  isAuthorizedToUse: true,
  serviceGroup: "O365",
  serviceSupportedRegion: "Global",
};

const LIST_RESULT: BgpServiceCommunityListResult = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities/skype",
      name: "skype",
      type: "Microsoft.Network/bgpServiceCommunities",
      properties: { bgpCommunities: [COMMUNITY], serviceName: "skype" },
    },
  ],
};

const PATH = "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities"
    );
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BgpServiceCommunities_List");
  });
});

describe("OrchidClient", () => {
  test("bgpServiceCommunitiesList hits the spec path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.bgpServiceCommunitiesList({ subscriptionId: "sub id", apiVersion: "2018-12-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/bgpServiceCommunities"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("bgpServiceCommunitiesListAll follows nextLink pages", async () => {
    const secondPage: BgpServiceCommunityListResult = {
      value: [
        {
          id: "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities/exchange",
          name: "exchange",
          properties: { serviceName: "exchange" },
        },
      ],
    };
    const firstPage: BgpServiceCommunityListResult = {
      nextLink: `https://management.azure.com${PATH}?api-version=2018-12-01&$skiptoken=page2`,
      value: LIST_RESULT.value ?? [],
    };
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "page2" ? json(secondPage) : json(firstPage)
    );
    const client = new OrchidClient({ fetch });
    const all = await client.bgpServiceCommunitiesListAll({ subscriptionId: "subid" });
    expect(all).toHaveLength(2);
    expect(all[1]?.name).toBe("exchange");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.bgpServiceCommunitiesList({ subscriptionId: "subid" })
    ).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.bgpServiceCommunitiesList({ subscriptionId: "s" }).catch((err: unknown) => err);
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
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path params, unsupported protocols and cross-origin nextLinks", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(PATH)).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.bgpServiceCommunitiesList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.resolveNextLink("https://evil.example/steal")).toThrow("SSRF blocked");
    expect(httpsClient.resolveNextLink(`${httpsClient.baseUrl}${PATH}`).origin).toBe(
      "https://management.azure.com"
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
      client.bgpServiceCommunitiesList({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes a tool per semantic operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities"
      );
      expect(tool.operationId).toBe("BgpServiceCommunities_List");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("list_all handler concatenates pages", async () => {
    const pageOne: BgpServiceCommunityListResult = {
      nextLink: `https://management.azure.com${PATH}?$skiptoken=p2`,
      value: [{ name: "skype" }],
    };
    const { fetch } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "p2" ? json({ value: [{ name: "exchange" }] }) : json(pageOne)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list_all");
    if (!tool) {
      throw new Error("bgp_service_communities_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", maxPages: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([{ name: "skype" }, { name: "exchange" }]);
  });

  test("validates input and reports HTTP failures through callTool", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bgp_service_communities_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("bgp_service_communities_list", { subscriptionId: "s" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
