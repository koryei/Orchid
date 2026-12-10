import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  feedText,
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

const FEED_HEADERS = {
  "Content-range": "0-10/1000",
  "Last-Modified": "Wed, 21 Oct 2015 07:28:00 GMT",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /item",
      "GET /item_group",
      "GET /item_priority",
      "GET /item_snapshot",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getItemFeed sends query, marketplace, range and accept headers", async () => {
    const payload = { items: [{ itemId: "v1|1|2", title: "Lamp" }] };
    const { fetch, calls } = mockFetch(() => json(payload, 206, FEED_HEADERS));
    const client = new OrchidClient({ fetch, marketplaceId: "EBAY_US" });
    const result = await client.getItemFeed({
      marketplaceId: "EBAY_US",
      range: "bytes=0-10485760",
      feedScope: "NEWLY_LISTED",
      categoryId: "15032",
      date: "20170925",
    });
    expect(result.status).toBe(206);
    expect(result.body).toEqual(payload);
    expect(result.contentRange).toBe("0-10/1000");
    expect(result.lastModified).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("https://api.ebay.com/buy/feed/v1_beta/item");
    expect(url.searchParams.get("feed_scope")).toBe("NEWLY_LISTED");
    expect(url.searchParams.get("category_id")).toBe("15032");
    expect(url.searchParams.get("date")).toBe("20170925");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(calls[0]?.headers.get("Range")).toBe("bytes=0-10485760");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json,text/tab-separated-values");
  });

  test("getItemGroupFeed returns raw TSV bytes when the chunk is tab separated", async () => {
    const tsv = "itemGroupId\ttitle\n123\tShirt\n";
    const { fetch, calls } = mockFetch(
      () =>
        new Response(tsv, {
          status: 200,
          headers: { "Content-Type": "text/tab-separated-values", ...FEED_HEADERS },
        })
    );
    const client = createClient({ fetch });
    const result = await client.getItemGroupFeed({
      marketplaceId: "EBAY_GB",
      feedScope: "ALL_ACTIVE",
      categoryId: "15032",
    });
    expect(result.body).toBeNull();
    expect(feedText(result)).toBe(tsv);
    expect(result.contentType).toBe("text/tab-separated-values");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/buy/feed/v1_beta/item_group");
    expect(url.searchParams.get("feed_scope")).toBe("ALL_ACTIVE");
    expect(url.searchParams.has("date")).toBe(false);
    expect(calls[0]?.headers.has("Range")).toBe(false);
  });

  test("getItemPriorityFeed and getItemSnapshotFeed hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemDelta: [] }, 200, FEED_HEADERS));
    const client = new OrchidClient({ fetch });
    await client.getItemPriorityFeed({
      marketplaceId: "EBAY_US",
      range: "bytes=0-1024",
      categoryId: "625",
      date: "20170925",
    });
    await client.getItemSnapshotFeed({
      marketplaceId: "EBAY_US",
      range: "bytes=0-1024",
      categoryId: "625",
      snapshotDate: "2017-09-16T02:00:00.000Z",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/buy/feed/v1_beta/item_priority");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/buy/feed/v1_beta/item_snapshot");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("snapshot_date")).toBe(
      "2017-09-16T02:00:00.000Z"
    );
  });

  test("rejects a malformed Range header before calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getItemFeed({
        marketplaceId: "EBAY_US",
        range: "0-1024",
        feedScope: "NEWLY_LISTED",
        categoryId: "625",
      })
    ).rejects.toThrow("Invalid Range header");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ items: [] }, 200)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getItemSnapshotFeed({
      marketplaceId: "EBAY_US",
      range: "bytes=0-10",
      categoryId: "625",
      snapshotDate: "2017-09-16T02:00:00.000Z",
    });
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getItemGroupFeed({ marketplaceId: "EBAY_US", feedScope: "ALL_ACTIVE", categoryId: "625" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 416 range errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "range" }, 416, { "Content-range": "*/1000" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getItemPriorityFeed({
        marketplaceId: "EBAY_US",
        range: "bytes=0-10",
        categoryId: "625",
        date: "20170925",
      })
    ).rejects.toThrow("HTTP 416");
    expect(calls).toHaveLength(1);
  });

  test("refreshes the OAuth token exactly once for concurrent calls", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ items: [] }, 200, FEED_HEADERS));
    const client = new OrchidClient({
      fetch,
      token: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getItemGroupFeed({ marketplaceId: "EBAY_US", feedScope: "ALL_ACTIVE", categoryId: "625" }),
      client.getItemGroupFeed({ marketplaceId: "EBAY_US", feedScope: "ALL_ACTIVE", categoryId: "625" }),
      client.getItemGroupFeed({ marketplaceId: "EBAY_US", feedScope: "ALL_ACTIVE", categoryId: "625" }),
    ]);
    expect(refreshes).toBe(1);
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
      client.getItemFeed(
        { marketplaceId: "EBAY_US", range: "bytes=0-1", feedScope: "ALL_ACTIVE", categoryId: "625" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe base URLs and traversal paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/item")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://api.ebay.com/buy/feed/v1_beta" });
    expect(() => client.buildUrl("/../oauth/token")).toThrow("Path traversal is not allowed");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /item", "GET /item_group", "GET /item_priority", "GET /item_snapshot"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_item_feed handler executes the SDK call and returns feed metadata", async () => {
    const { fetch } = mockFetch(() => json({ items: [{ itemId: "v1|1|2" }] }, 206, FEED_HEADERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_item_feed");
    if (!tool) {
      throw new Error("get_item_feed tool missing");
    }
    const result = await tool.handler({
      marketplaceId: "EBAY_US",
      range: "bytes=0-10",
      feedScope: "NEWLY_LISTED",
      categoryId: "625",
      date: "20170925",
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { status: number; body: unknown };
    expect(payload.status).toBe(206);
    expect(payload.body).toEqual({ items: [{ itemId: "v1|1|2" }] });
  });

  test("get_item_snapshot_feed validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_item_snapshot_feed", {
      marketplaceId: "EBAY_US",
      range: "bytes=0-10",
      categoryId: "625",
      snapshotDate: "not-a-date",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_item_snapshot_feed", {
      marketplaceId: "EBAY_US",
      range: "bytes=0-10",
      categoryId: "625",
      snapshotDate: "2017-09-16T02:00:00.000Z",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
