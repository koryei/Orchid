import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceCommunityClient,
  createClient,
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

const SUBSCRIPTION = "subid";
const BASE = "https://management.azure.com";
const COMMUNITY_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/bgpServiceCommunities`;

const SAMPLE = {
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ServiceCommunityClient", () => {
  test("listBgpServiceCommunities targets the subscription path and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new ServiceCommunityClient({ fetch, token: "secret-token" });
    await expect(client.listBgpServiceCommunities({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(
      SAMPLE
    );

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(COMMUNITY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("honours a per-call api-version override and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listBgpServiceCommunities({ subscriptionId: "sub/one", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2Fone/providers/Microsoft.Network/bgpServiceCommunities"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("listAllBgpServiceCommunities follows nextLink pagination", async () => {
    const nextLink = `${BASE}${COMMUNITY_PATH}?api-version=2019-04-01&$skiptoken=page2`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "skype" }], nextLink })
        : json({ value: [{ name: "exchange" }] })
    );
    const client = new ServiceCommunityClient({ fetch });
    const all = await client.listAllBgpServiceCommunities({ subscriptionId: SUBSCRIPTION });
    expect(all.map((entry) => entry.name)).toEqual(["skype", "exchange"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new ServiceCommunityClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listBgpServiceCommunities({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(
      SAMPLE
    );
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new ServiceCommunityClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listBgpServiceCommunities({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection and cross-origin nextLinks", async () => {
    const client = new ServiceCommunityClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/../secrets")).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => client.buildUrl("/certs", { "api-version": "a\r\nHost: evil" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new ServiceCommunityClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch");
    await expect(
      new ServiceCommunityClient({
        baseUrl: BASE,
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).listBgpServiceCommunities({ subscriptionId: SUBSCRIPTION })
    ).rejects.toThrow("HTTP 500");
  });
});

describe("MCP server", () => {
  test("exposes strict Zod tools with handlers for every OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBeGreaterThanOrEqual(1);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bgp_service_communities_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new ServiceCommunityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bgp_service_communities_list");
    if (!tool) {
      throw new Error("bgp_service_communities_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(SAMPLE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COMMUNITY_PATH);
  });

  test("validates the subscription id and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json("unauthorized", 401));
    const server = createMcpServer(new ServiceCommunityClient({ fetch }));
    const invalid = await server.callTool("bgp_service_communities_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bgp_service_communities_list", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_all tool paginates and unknown tools fail", async () => {
    const nextLink = `${BASE}${COMMUNITY_PATH}?api-version=2019-04-01&$skiptoken=p2`;
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "skype" }], nextLink })
        : json({ value: [{ name: "exchange" }] })
    );
    const server = createMcpServer(new ServiceCommunityClient({ fetch }));
    const result = await server.callTool("bgp_service_communities_list_all", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(result.isError).toBeUndefined();
    const names = JSON.parse(result.content[0]?.text ?? "[]").map(
      (entry: { name?: string }) => entry.name
    );
    expect(names).toEqual(["skype", "exchange"]);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });
});
