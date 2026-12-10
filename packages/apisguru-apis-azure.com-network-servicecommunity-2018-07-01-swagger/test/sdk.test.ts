import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BgpServiceCommunity,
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

const SKYPE: BgpServiceCommunity = {
  id: "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities/skype",
  name: "skype",
  properties: {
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
    serviceName: "skype",
  },
  type: "Microsoft.Network/bgpServiceCommunities",
};

const LIST: BgpServiceCommunityListResult = { value: [SKYPE] };

const COLLECTION_PATH = "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities";
const NEXT_LINK = `${COLLECTION_PATH}?page=2`;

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
  test("bgpServiceCommunitiesList hits the documented path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.bgpServiceCommunitiesList({ subscriptionId: "subid" });
    expect(result).toEqual(LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.bgpServiceCommunitiesList({ subscriptionId: "sub id", apiVersion: "2018-06-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Network/bgpServiceCommunities");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("rejects an empty subscriptionId before issuing a request", async () => {
    const client = new OrchidClient();
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).resolves.toEqual(LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .bgpServiceCommunitiesList({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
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

  test("rejects a truncated streamed payload captured in test/patch.txt", async () => {
    const truncated = await Bun.file(new URL("./patch.txt", import.meta.url)).text();
    expect(truncated.length).toBeGreaterThan(0);
    const { fetch } = mockFetch(() => new Response(truncated, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.bgpServiceCommunitiesList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("listAllBgpServiceCommunities follows nextLink until exhausted", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [SKYPE], nextLink: NEXT_LINK })
        : json({ value: [{ ...SKYPE, name: "exchange" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllBgpServiceCommunities({ subscriptionId: "subid" });
    expect(all).toHaveLength(2);
    expect(all[1]?.name).toBe("exchange");
    expect(calls).toHaveLength(2);
  });

  test("rejects unsupported protocols and keeps every URL on the trusted origin", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/providers/Microsoft.Network/bgpServiceCommunities")).toThrow(
      "Unsupported protocol"
    );
    const https = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(https.buildUrl("https://evil.test/steal").origin).toBe("https://management.azure.com");
    expect(https.buildUrl("//evil.test/steal").hostname).toBe("management.azure.com");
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
  test("exposes a tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST));
    expect(calls[0]?.method).toBe("GET");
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

  test("list_all tool paginates and unknown tools error", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [SKYPE], nextLink: NEXT_LINK })
        : json({ value: [{ ...SKYPE, name: "exchange" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("bgp_service_communities_list_all", { subscriptionId: "subid" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "[]")).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });
});
