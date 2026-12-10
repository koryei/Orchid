import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NtropyClient,
  SDK_ENDPOINTS,
  createClient,
  type BusinessBatch,
  type ConsumerBatch,
} from "../src/client.js";
import {
  BatchIdInput,
  MCP_TOOLS,
  createBusinessBatchTool,
  createConsumerBatchTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const BUSINESS_BATCH: BusinessBatch = {
  id: "urn:uuid:d4b197a2-f2cf-8302-0ef8-566",
  progress: 100,
  status: "finished",
  updated_at: "1949-08-24T23:09:35.824Z",
  results: [
    {
      labels: ["Cloud computing", "Infrastructure"],
      logo: "https://logo.clearbit.com/aws.amazon.com",
      merchant: "Amazon Web Services",
      transaction_id: "xbx8YP14g565Xketw3tFmn4yp49x3tbj9mD8DB4fM8DDY6x",
      website: "https://aws.amazon.com/",
    },
  ],
};

const CONSUMER_BATCH: ConsumerBatch = {
  id: "5d13df6c-6a20-59b6-9259-fb4f0ad90411",
  progress: 50,
  status: "finished",
  updated_at: "2014-05-05T08:09:39.758Z",
  results: [
    {
      contact: { email: "user@example.test", phone: "555-0100" },
      labels: ["Groceries"],
      location: { address: "1 Main St", city: "Springfield", country: "US", lat: 1.5, lon: -2.5, postal_code: "12345" },
      logo: "https://logo.clearbit.com/shop.test",
      merchant: "Corner Shop",
      person: "Jane Doe",
      rating: { reviews: 12, value: 4.5 },
      transaction_id: "txn-consumer-1",
      website: "https://shop.test",
    },
  ],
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

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    expect(MCP_TOOLS.length).toBe(2);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_business_batch")?.path).toBe("/classifier/business/batch/{id}");
    expect(findTool("get_consumer_batch")?.path).toBe("/classifier/consumer/batch/{id}");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("NtropyClient", () => {
  test("fetches a business batch and encodes the path id", async () => {
    const mock = makeFetch([jsonResponse(BUSINESS_BATCH)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBusinessBatch({ id: "247ee045-3d04-4b3c-872b-a9160b810f33" });

    expect(result.status).toBe("finished");
    expect(result.results?.[0]?.merchant).toBe("Amazon Web Services");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ntropy.network");
    expect(url.pathname).toBe("/classifier/business/batch/247ee045-3d04-4b3c-872b-a9160b810f33");
  });

  test("fetches a consumer batch from a custom base url", async () => {
    const mock = makeFetch([jsonResponse(CONSUMER_BATCH)]);
    const client = new NtropyClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getConsumerBatch({ id: "batch/with space" });

    expect(result.results?.[0]?.person).toBe("Jane Doe");
    expect(result.results?.[0]?.rating?.value).toBe(4.5);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/classifier/consumer/batch/batch%2Fwith%20space");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(BUSINESS_BATCH),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getBusinessBatch({ id: "abc" });

    expect(result.id).toBe(BUSINESS_BATCH.id);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(CONSUMER_BATCH),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getConsumerBatch({ id: "abc" });

    expect(result.status).toBe("finished");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getBusinessBatch({ id: "abc" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getConsumerBatch({ id: "abc" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(BUSINESS_BATCH)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getBusinessBatch({ id: "" })).rejects.toThrow("id is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(BUSINESS_BATCH)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getBusinessBatch({ id: "abc" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("business batch handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(BUSINESS_BATCH)]);
    const tool = createBusinessBatchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: "batch-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results?.[0]?.website).toBe("https://aws.amazon.com/");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/classifier/business/batch/batch-1");
  });

  test("consumer batch handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CONSUMER_BATCH)]);
    const tool = createConsumerBatchTool({ fetch: mock.fetch });
    const result = await tool.handler({ id: "batch-2" });

    expect(result.results?.[0]?.contact?.email).toBe("user@example.test");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/classifier/consumer/batch/batch-2");
  });

  test("BatchIdInput rejects empty ids and unknown properties", () => {
    expect(BatchIdInput.safeParse({ id: "" }).success).toBe(false);
    expect(BatchIdInput.safeParse({ id: "ok", unexpected: true }).success).toBe(false);
    expect(BatchIdInput.safeParse({ id: "ok" }).success).toBe(true);
  });
});
