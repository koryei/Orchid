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

const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
const COMMUNITIES_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities";
const COMMUNITIES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/bgpServiceCommunities`;

const COMMUNITIES: BgpServiceCommunityListResult = {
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
};

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${COMMUNITIES_TEMPLATE}`]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("BgpServiceCommunities_List");
  });
});

describe("OrchidClient", () => {
  test("bgpServiceCommunitiesList hits the communities path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID });
    expect(result).toEqual(COMMUNITIES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(COMMUNITIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("honours an api-version override and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    let refreshes = 0;
    const client = createClient({
      fetch,
      apiVersion: "2017-09-01",
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID }, { apiVersion: "2019-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITIES));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.bgpServiceCommunitiesList({ subscriptionId: "sub id" });
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/bgpServiceCommunities"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(COMMUNITIES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID })).resolves.toEqual(COMMUNITIES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and rejects unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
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
      client.bgpServiceCommunitiesList({ subscriptionId: SUB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${COMMUNITIES_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COMMUNITIES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COMMUNITIES));
  });

  test("validates input and reports HTTP failures through the server", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bgp_service_communities_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bgp_service_communities_list", { subscriptionId: SUB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
