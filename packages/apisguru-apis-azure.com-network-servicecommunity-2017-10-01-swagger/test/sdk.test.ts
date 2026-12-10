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

const COMMUNITY_PATH = "/subscriptions/subid/providers/Microsoft.Network/bgpServiceCommunities";
const COMMUNITY_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities";

const COMMUNITY_PAGE = {
  value: [
    {
      id: `${COMMUNITY_PATH}/skype`,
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COMMUNITY_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(API_VERSION).toBe("2017-10-01");
  });
});

describe("OrchidClient", () => {
  test("listBgpServiceCommunities builds the Azure management URL and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(COMMUNITY_PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.listBgpServiceCommunities({ subscriptionId: "subid" });

    expect(result.value?.[0]?.name).toBe("skype");
    expect(result.value?.[0]?.properties?.bgpCommunities?.[0]?.communityValue).toBe("12076:5030");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COMMUNITY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("sends the bearer token and honours the per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "secret-token", subscriptionId: "default-sub" });
    await client.listBgpServiceCommunities({ subscriptionId: "sub-2", apiVersion: "2017-10-01" });

    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-2/providers/Microsoft.Network/bgpServiceCommunities");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("falls back to the constructor subscriptionId and rejects missing ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "constructor-sub" });
    await client.listBgpServiceCommunities({ subscriptionId: "" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/subscriptions/constructor-sub/");

    const bare = new OrchidClient({ fetch });
    await expect(bare.listBgpServiceCommunities({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
  });

  test("rejects path-traversal subscription ids and non-http base URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listBgpServiceCommunities({ subscriptionId: "../other" })).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(client.listBgpServiceCommunities({ subscriptionId: "a/b" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl(COMMUNITY_PATH)
    ).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COMMUNITY_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listBgpServiceCommunities({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listBgpServiceCommunities({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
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
    await expect(client.listBgpServiceCommunities({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBgpServiceCommunities({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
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
      client.listBgpServiceCommunities({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("listAllBgpServiceCommunities follows nextLink pagination", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "skype" }], nextLink: `${COMMUNITY_PATH}?$skiptoken=page2` })
        : json({ value: [{ name: "exchange" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllBgpServiceCommunities({ subscriptionId: "subid" });
    expect(all.map((entry) => entry.name)).toEqual(["skype", "exchange"]);
    expect(calls).toHaveLength(2);
  });

  test("blocks cross-origin nextLink values", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://attacker.test/steal?token=1" })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.listAllBgpServiceCommunities({ subscriptionId: "subid" })).rejects.toThrow(
      "nextLink origin mismatch (SSRF blocked)"
    );
  });
});

describe("MCP server", () => {
  test("exposes a tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.has(`GET ${COMMUNITY_TEMPLATE}`)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COMMUNITY_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"skype\"");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("bgp_service_communities_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("bgp_service_communities_list", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const traversal = await server.callTool("bgp_service_communities_list", { subscriptionId: "../other" });
    expect(traversal.isError).toBe(true);
  });

  test("list_all tool paginates and unknown tools return an error result", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "skype" }], nextLink: `${COMMUNITY_PATH}?page=2` })
        : json({ value: [{ name: "exchange" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const all = await server.callTool("bgp_service_communities_list_all", { subscriptionId: "subid" });
    expect(all.isError).toBeUndefined();
    expect(all.content[0]?.text).toBe("[{\"name\":\"skype\"},{\"name\":\"exchange\"}]");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
