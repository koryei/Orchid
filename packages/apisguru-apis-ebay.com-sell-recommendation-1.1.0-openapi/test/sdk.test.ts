import { describe, expect, test } from "bun:test";
import {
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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const recommendationPage = {
  href: "https://api.ebay.com/sell/recommendation/v1/find?limit=10&offset=0",
  limit: 10,
  offset: 0,
  total: 1,
  listingRecommendations: [
    {
      listingId: "110564812345",
      marketing: {
        ad: {
          promoteWithAd: "RECOMMENDED",
          bidPercentages: [
            { basis: "ITEM", value: "4.5" },
            { basis: "TRENDING", value: "3.2" },
          ],
        },
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /find"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("findListingRecommendations posts to /find and decodes the page", async () => {
    const { fetch, calls } = mockFetch(() => json(recommendationPage));
    const client = new OrchidClient({ fetch });
    const page = await client.findListingRecommendations({ marketplaceId: "EBAY_US" });
    expect(page.total).toBe(1);
    expect(page.listingRecommendations?.[0]?.listingId).toBe("110564812345");
    expect(page.listingRecommendations?.[0]?.marketing?.ad?.bidPercentages?.[0]?.basis).toBe("ITEM");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ebay.com/sell/recommendation/v1/find");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("sends query parameters, JSON body, bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(recommendationPage));
    const client = createClient({ fetch, accessToken: "app-token", headers: { "X-Trace-Id": "abc" } });
    await client.findListingRecommendations({
      marketplaceId: "EBAY_GB",
      filter: "recommendationTypes:{AD}",
      limit: "10",
      offset: "0",
      body: { listingIds: ["110564812345"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("recommendationTypes:{AD}");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ listingIds: ["110564812345"] });
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(recommendationPage));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/recommendation/", timeoutMs: 1_000 });
    await client.findListingRecommendations({ marketplaceId: "EBAY_US" }, { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/recommendation/find");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(recommendationPage)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.findListingRecommendations({ marketplaceId: "EBAY_US" });
    expect(page.limit).toBe(10);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.findListingRecommendations({ marketplaceId: "EBAY_US" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid marketplace" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.findListingRecommendations({ marketplaceId: "NOPE" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.findListingRecommendations({ marketplaceId: "EBAY_US" })).rejects.toThrow(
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
      client.findListingRecommendations({ marketplaceId: "EBAY_US" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/find")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(recommendationPage));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.findListingRecommendations({ marketplaceId: "EBAY_US" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /find"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ marketplaceId: "EBAY_US", limit: "many" }).success).toBe(false);
    }
  });

  test("find_listing_recommendations handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(recommendationPage));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "find_listing_recommendations");
    if (!tool) {
      throw new Error("find_listing_recommendations tool missing");
    }
    const result = await tool.handler({ marketplaceId: "EBAY_US", listingIds: ["110564812345"] });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.listingRecommendations[0].marketing.ad.promoteWithAd).toBe("RECOMMENDED");
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ listingIds: ["110564812345"] });
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("find_listing_recommendations", { marketplaceId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("find_listing_recommendations", { marketplaceId: "EBAY_US" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(recommendationPage)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
