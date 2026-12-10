import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BgpServiceCommunitiesClient,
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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LIST_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/bgpServiceCommunities`;

const PAYLOAD: BgpServiceCommunityListResult = {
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
  nextLink: "next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BgpServiceCommunities_List");
  });
});

describe("BgpServiceCommunitiesClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PAYLOAD));
    const client = new BgpServiceCommunitiesClient({ fetch, token: "secret-token" });
    const result = await client.list(SUBSCRIPTION);
    expect(result).toEqual(PAYLOAD);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list honours an explicit api-version override and a trailing-slash base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await expect(client.list(SUBSCRIPTION, { apiVersion: "2018-06-01" })).resolves.toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(url.pathname).toBe(LIST_PATH);
  });

  test("list encodes the subscription segment and rejects traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list("sub id/one");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id%2Fone/providers/Microsoft.Network/bgpServiceCommunities"
    );
    await expect(client.list("..")).rejects.toThrow("Path traversal segment rejected");
    await expect(client.list("")).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAYLOAD)
    );
    const client = new BgpServiceCommunitiesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new BgpServiceCommunitiesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.list(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF headers and non-HTTP base URLs", async () => {
    const malformed = new BgpServiceCommunitiesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    const crlf = new BgpServiceCommunitiesClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nInjected: b" },
    });
    await expect(crlf.list(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new BgpServiceCommunitiesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const url = new BgpServiceCommunitiesClient().buildUrl(LIST_PATH, { empty: "", skip: undefined, n: 7 });
    expect(url.search).toBe("?n=7");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAYLOAD));
    const tools = createMcpTools(new BgpServiceCommunitiesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PAYLOAD);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LIST_PATH);
  });

  test("validates input, reports HTTP failures and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new BgpServiceCommunitiesClient({ fetch }));
    const invalid = await server.callTool("bgp_service_communities_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("bgp_service_communities_list", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
