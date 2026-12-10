import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ReviewsAndRatingsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  DeleteMultipleReviewsInput,
  ListReviewsInput,
  MCP_TOOLS,
  SaveReviewInput,
  createGetProductRatingTool,
  createListReviewsTool,
  createSaveReviewTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SAMPLE_REVIEW = {
  approved: false,
  id: "5323fdaa-c012-11ec-835d-0ebee58edbb3",
  locale: "en-US",
  location: null,
  pastReviews: null,
  productId: "65444",
  rating: 5,
  reviewDateTime: "04/19/2022 18:55:58",
  reviewerName: "Arturo",
  searchDate: "2022-04-19T18:55:58Z",
  shopperId: "user@email.com",
  sku: "2",
  text: "It is the best product that I have seen",
  title: "Good Product",
  verifiedPurchaser: false,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 8 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "DELETE /review/{reviewId}",
      "DELETE /reviews",
      "GET /rating/{productId}",
      "GET /review/{reviewId}",
      "GET /reviews",
      "PATCH /review/{reviewId}",
      "POST /review",
      "POST /reviews",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(8);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_reviews")?.path).toBe("/reviews");
  });
});

describe("ReviewsAndRatingsClient", () => {
  test("getProductRating builds the path and returns the rating payload", async () => {
    const mock = makeFetch([jsonResponse({ average: 3.86, totalCount: 7 })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/reviews-and-ratings/api" });
    const result = await client.getProductRating("1");

    expect(result.average).toBe(3.86);
    expect(result.totalCount).toBe(7);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://example.test/reviews-and-ratings/api/rating/1");
  });

  test("saveReview posts JSON to /review with app key and token headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REVIEW)]);
    const client = new ReviewsAndRatingsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      appKey: "key-value",
      appToken: "token-value",
    });
    const result = await client.saveReview({
      productId: "65444",
      rating: 5,
      reviewerName: "Arturo",
      text: "It is the best product that I have seen",
      title: "Good Product",
    });

    expect(result.id).toBe("5323fdaa-c012-11ec-835d-0ebee58edbb3");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://example.test/api/review");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      productId: "65444",
      rating: 5,
      reviewerName: "Arturo",
      text: "It is the best product that I have seen",
      title: "Good Product",
    });
  });

  test("getReviewById and deleteReview address /review/{reviewId}", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REVIEW), jsonResponse(true)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });

    const review = await client.getReviewById("1");
    expect(review.productId).toBe("65444");
    const deleted = await client.deleteReview("1");
    expect(deleted).toBe(true);

    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe("https://example.test/api/review/1");
    expect(mock.calls[1]?.method).toBe("DELETE");
    expect(mock.calls[1]?.url).toBe("https://example.test/api/review/1");
  });

  test("editReview patches the review body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REVIEW)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.editReview("abc", {
      productId: "1",
      rating: 5,
      title: "Great product",
      text: "Great product.",
      reviewerName: "Arturo",
      verifiedPurchaser: false,
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toMatchObject({
      productId: "1",
      rating: 5,
      verifiedPurchaser: false,
    });
  });

  test("listReviews serializes every query parameter", async () => {
    const mock = makeFetch([
      jsonResponse({ data: [SAMPLE_REVIEW], range: { from: 0, to: 3, total: 26 } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.listReviews({
      search_term: "anon",
      from: "0",
      to: "3",
      order_by: "reviewDateTime:asc",
      status: true,
      product_id: "880035",
    });

    expect(result.range?.total).toBe(26);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/reviews");
    expect(url.searchParams.get("search_term")).toBe("anon");
    expect(url.searchParams.get("from")).toBe("0");
    expect(url.searchParams.get("to")).toBe("3");
    expect(url.searchParams.get("order_by")).toBe("reviewDateTime:asc");
    expect(url.searchParams.get("status")).toBe("true");
    expect(url.searchParams.get("product_id")).toBe("880035");
  });

  test("deleteMultipleReviews sends the id array and saveMultipleReviews returns ids", async () => {
    const mock = makeFetch([
      jsonResponse(true),
      jsonResponse(["8e1a5e11-c0c9-11ec-835d-0a591b8a3ec1"]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });

    await client.deleteMultipleReviews(["1", "2"]);
    expect(JSON.parse(mock.calls[0]?.body ?? "[]")).toEqual(["1", "2"]);

    const ids = await client.saveMultipleReviews([
      {
        productId: "1",
        rating: 4,
        title: "test",
        text: "test multiple reviews",
        reviewerName: "Arturo",
        approved: false,
        verifiedPurchaser: false,
      },
    ]);
    expect(ids).toEqual(["8e1a5e11-c0c9-11ec-835d-0a591b8a3ec1"]);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ average: 4.5, totalCount: 2 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api", baseDelayMs: 1 });
    const result = await client.getProductRating("9");

    expect(result.average).toBe(4.5);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_REVIEW),
    ]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.getReviewById("1");

    expect(result.rating).toBe(5);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api", baseDelayMs: 1 });

    await expect(client.getProductRating("1")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api", baseDelayMs: 1 });

    await expect(client.getProductRating("1")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ average: 1 })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });

    await expect(client.getProductRating("")).rejects.toThrow("productId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({ average: 1 })]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      headers: { "X-Evil": "value\r\nInjected: 1" },
    });

    await expect(client.getProductRating("1")).rejects.toThrow("Invalid CRLF");
  });

  test("defaults to the VTEX account base URL", async () => {
    const mock = makeFetch([jsonResponse({ average: 2, totalCount: 1 })]);
    const client = createClient({ fetch: mock.fetch, accountName: "mystore" });
    await client.getProductRating("5");

    expect(mock.calls[0]?.url).toBe(
      "https://mystore.myvtex.com/reviews-and-ratings/api/rating/5"
    );
  });
});

describe("MCP tool handlers", () => {
  test("get_product_rating handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ average: 3.86, totalCount: 7 })]);
    const tool = createGetProductRatingTool({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const parsed = tool.inputSchema.safeParse({ productId: "1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.totalCount).toBe(7);
    expect(mock.calls[0]?.url).toBe("https://example.test/api/rating/1");
  });

  test("save_review handler forwards the review payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REVIEW)]);
    const tool = createSaveReviewTool({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const parsed = SaveReviewInput.safeParse({
      productId: "65444",
      rating: 5,
      title: "Good Product",
      text: "It is the best product that I have seen",
      reviewerName: "Arturo",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.reviewerName).toBe("Arturo");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("list_reviews handler passes query parameters through", async () => {
    const mock = makeFetch([jsonResponse({ data: [], range: { from: 0, to: 3, total: 0 } })]);
    const tool = createListReviewsTool({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await tool.handler({
      search_term: "x",
      from: "0",
      to: "3",
      order_by: "id",
      status: false,
      product_id: "1",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("status")).toBe("false");
    expect(url.searchParams.get("search_term")).toBe("x");
  });

  test("schemas reject empty strings and unknown properties", () => {
    expect(SaveReviewInput.safeParse({}).success).toBe(false);
    expect(
      SaveReviewInput.safeParse({
        productId: "1",
        rating: 5,
        title: "t",
        text: "x",
        reviewerName: "n",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(ListReviewsInput.safeParse({ status: true }).success).toBe(false);
    expect(DeleteMultipleReviewsInput.safeParse({ reviewIds: [] }).success).toBe(false);
    expect(DeleteMultipleReviewsInput.safeParse({ reviewIds: ["a"] }).success).toBe(true);
  });
});
