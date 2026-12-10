import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ItemDraft,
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

function json(body: unknown, status = 201, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const draft: ItemDraft = {
  categoryId: "9355",
  condition: "NEW",
  format: "FIXED_PRICE",
  pricingSummary: { price: { currency: "USD", value: "19.99" } },
  product: {
    title: "Levi's 501 size 10 black jeans",
    brand: "Levi's",
    imageUrls: ["https://example.test/pic.jpg"],
    aspects: [{ name: "Color", values: ["Black"] }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /item_draft/"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createItemDraft posts the draft and forwards required headers", async () => {
    const payload = {
      itemDraftId: "draft-1",
      sellFlowUrl: "https://www.ebay.com/sl/sell",
      sellFlowNativeUri: "ebay://sell",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.createItemDraft({
      marketplaceId: "EBAY_US",
      contentLanguage: "en-US",
      itemDraft: draft,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.ebay.com/sell/listing/v1_beta/item_draft/");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(call?.headers.get("Content-Language")).toBe("en-US");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(draft);
  });

  test("omits optional headers and body when not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemDraftId: "draft-2" }));
    const client = createClient({ fetch });
    await client.createItemDraft({ marketplaceId: "EBAY_CA" });
    const call = calls[0];
    expect(call?.headers.get("Content-Language")).toBeNull();
    expect(call?.headers.get("Authorization")).toBeNull();
    expect(call?.body).toBeUndefined();
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.createItemDraft({ marketplaceId: "EBAY_GB" });
    expect(calls[0]?.url).toBe("https://example.test/api/item_draft/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ itemDraftId: "d" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createItemDraft({ marketplaceId: "EBAY_US" })).resolves.toEqual({
      itemDraftId: "d",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorId: 155000, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createItemDraft({ marketplaceId: "EBAY_US" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorId: 155000, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorId: 155002, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createItemDraft({ marketplaceId: "" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 201 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createItemDraft({ marketplaceId: "EBAY_US" })).rejects.toThrow(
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
      client.createItemDraft({ marketplaceId: "EBAY_US" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/item_draft/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.createItemDraft({ marketplaceId: "EBAY_US" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /item_draft/"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_item_draft handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemDraftId: "draft-9" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_item_draft");
    if (!tool) {
      throw new Error("create_item_draft tool missing");
    }
    const result = await tool.handler({ marketplaceId: "EBAY_US", itemDraft: draft });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"itemDraftId\":\"draft-9\"}");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
  });

  test("create_item_draft validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_item_draft", { marketplaceId: 5 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("create_item_draft", {});
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("create_item_draft reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorId: 155000, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_item_draft", { marketplaceId: "EBAY_US" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
