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

const bestSelling = {
  merchandisedProducts: [
    {
      epid: "1234567890",
      title: "Canon EOS R10 Camera",
      averageRating: "4.7",
      ratingCount: 128,
      reviewCount: 42,
      image: { imageUrl: "https://i.ebayimg.com/images/1.jpg" },
      marketPriceDetails: [
        { conditionGroup: "NEW", conditionIds: ["1000"], estimatedStartPrice: { currency: "USD", value: "899.99" } },
      ],
      ratingAspects: [
        {
          count: 10,
          description: "Is it a good value",
          name: "TRUE",
          ratingAspectDistributions: [{ count: 8, percentage: "80.0", value: "TRUE" }],
        },
      ],
    },
  ],
  warnings: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /merchandised_product"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMerchandisedProducts serialises query params and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(bestSelling));
    const client = new OrchidClient({ fetch });
    const result = await client.getMerchandisedProducts({
      category_id: "9355",
      metric_name: "BEST_SELLING",
      limit: "10",
      aspect_filter: "Brand:Canon",
    });
    expect(result.merchandisedProducts?.[0]?.epid).toBe("1234567890");
    expect(result.merchandisedProducts?.[0]?.marketPriceDetails?.[0]?.estimatedStartPrice?.value).toBe("899.99");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe("https://api.ebay.com/buy/marketing/v1_beta/merchandised_product");
    expect(url.searchParams.get("category_id")).toBe("9355");
    expect(url.searchParams.get("metric_name")).toBe("BEST_SELLING");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("aspect_filter")).toBe("Brand:Canon");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("omits undefined optional parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(bestSelling));
    const client = createClient({ fetch });
    await client.getMerchandisedProducts({ category_id: "31388", metric_name: "BEST_SELLING" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("limit")).toBe(false);
    expect(url.searchParams.has("aspect_filter")).toBe(false);
    expect(url.searchParams.get("category_id")).toBe("31388");
  });

  test("sends the OAuth bearer token and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(bestSelling));
    const client = createClient({ fetch, accessToken: "app-token", headers: { "X-Trace-Id": "abc" } });
    await client.getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(bestSelling));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/marketing/", timeoutMs: 1_000 });
    await client.getMerchandisedProducts(
      { category_id: "9355", metric_name: "BEST_SELLING" },
      { timeoutMs: 5_000 }
    );
    expect(calls[0]?.url).toBe(
      "https://sandbox.test/marketing/merchandised_product?category_id=9355&metric_name=BEST_SELLING"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(bestSelling)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" });
    expect(result.merchandisedProducts).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errors: [{ errorId: 70002, message: "The metric_name is invalid." }] }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getMerchandisedProducts({ category_id: "9355", metric_name: "WRONG" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and protocol-relative paths", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/merchandised_product")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://api.ebay.com/buy/marketing/v1_beta" });
    expect(() => httpsClient.buildUrl("//evil.test/steal")).toThrow("path rejected");
    expect(() => httpsClient.buildUrl("/\\\\evil.test/steal")).toThrow("path rejected");
    expect(httpsClient.buildUrl("/merchandised_product").origin).toBe("https://api.ebay.com");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(bestSelling));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(
      client.getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /merchandised_product"]);
    for (const tool of MCP_TOOLS) {
      expect(tool.operationId).toBe("getMerchandisedProducts");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ category_id: "1", metric_name: "BEST_SELLING", extra: 1 }).success).toBe(
        false
      );
    }
  });

  test("get_merchandised_products handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(bestSelling));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_merchandised_products");
    if (!tool) {
      throw new Error("get_merchandised_products tool missing");
    }
    const result = await tool.handler({ category_id: "9355", metric_name: "BEST_SELLING", limit: "5" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.merchandisedProducts[0].title).toBe("Canon EOS R10 Camera");
    expect(decoded.merchandisedProducts[0].ratingAspects[0].ratingAspectDistributions[0].percentage).toBe("80.0");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ errorId: 70002 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_merchandised_products", { category_id: "9355" });
    expect(invalid.isError).toBe(true);
    const badLimit = await server.callTool("get_merchandised_products", {
      category_id: "9355",
      metric_name: "BEST_SELLING",
      limit: "many",
    });
    expect(badLimit.isError).toBe(true);
    const failure = await server.callTool("get_merchandised_products", {
      category_id: "9355",
      metric_name: "BEST_SELLING",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(bestSelling)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-ebay.com-buy-marketing-v1_beta.2.0-openapi");
    expect(server.version).toBe("v1_beta.2.0");
  });
});
