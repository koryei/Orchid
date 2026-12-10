import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UsageAggregatePage,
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

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const USAGE_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce/subscriberUsageAggregates`;
const START = "2017-08-01T00:00:00.00Z";
const END = "2017-08-02T00:00:00.00Z";

const PAGE: UsageAggregatePage = {
  nextLink: "",
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce/subscriberUsageAggregates/agg-1`,
      name: "agg-1",
      type: "Microsoft.Commerce/subscriberUsageAggregates",
      location: "local",
      properties: {
        instanceData: '{"vm":"web-01"}',
        meterId: "meter-1",
        quantity: "1.5",
        subscriptionId: "tenant-sub",
        usageStartTime: START,
        usageEndTime: END,
      },
    },
  ],
};

const BASE_PARAMS = { reportedStartTime: START, reportedEndTime: END };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Commerce/subscriberUsageAggregates",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("SubscriberUsageAggregates_List");
  });
});

describe("OrchidClient", () => {
  test("subscriberUsageAggregatesList hits the usage path with required query params", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-value", subscriptionId: SUBSCRIPTION_ID });
    const result = await client.subscriberUsageAggregatesList(BASE_PARAMS);
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.local.azurestack.external");
    expect(url.pathname).toBe(USAGE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(url.searchParams.get("reportedStartTime")).toBe(START);
    expect(url.searchParams.get("reportedEndTime")).toBe(END);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("forwards optional filters and a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [] }));
    const client = createClient({ fetch });
    await client.subscriberUsageAggregatesList({
      ...BASE_PARAMS,
      subscriptionId: SUBSCRIPTION_ID,
      aggregationGranularity: "Hourly",
      subscriberId: "tenant-sub",
      continuationToken: "token-2",
      apiVersion: "2019-08-08",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
    expect(url.searchParams.get("aggregationGranularity")).toBe("Hourly");
    expect(url.searchParams.get("subscriberId")).toBe("tenant-sub");
    expect(url.searchParams.get("continuationToken")).toBe("token-2");
  });

  test("requires a subscription id and rejects path traversal segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.subscriberUsageAggregatesList(BASE_PARAMS)).rejects.toThrow(
      "subscriptionId is required"
    );
    await expect(
      client.subscriberUsageAggregatesList({ ...BASE_PARAMS, subscriptionId: "../other" })
    ).rejects.toThrow("Invalid path segment");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUBSCRIPTION_ID });
    await expect(client.subscriberUsageAggregatesList(BASE_PARAMS)).resolves.toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUBSCRIPTION_ID });
    const error = await client.subscriberUsageAggregatesList(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, subscriptionId: SUBSCRIPTION_ID });
    await expect(client.subscriberUsageAggregatesList(BASE_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUBSCRIPTION_ID });
    await expect(client.subscriberUsageAggregatesList(BASE_PARAMS)).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, subscriptionId: SUBSCRIPTION_ID });
    await expect(
      client.subscriberUsageAggregatesList(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl(USAGE_PATH)).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test/" });
    expect(ok.buildUrl(USAGE_PATH).origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      headers: { "x-bad": "a\r\nb" },
      subscriptionId: SUBSCRIPTION_ID,
    });
    await expect(client.subscriberUsageAggregatesList(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Commerce/subscriberUsageAggregates",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscriber_usage_aggregates_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION_ID }));
    const tool = tools.find((entry) => entry.name === "subscriber_usage_aggregates_list");
    if (!tool) {
      throw new Error("subscriber_usage_aggregates_list tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USAGE_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION_ID }));
    const invalid = await server.callTool("subscriber_usage_aggregates_list", {
      reportedStartTime: "not-a-date",
      reportedEndTime: END,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriber_usage_aggregates_list", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUBSCRIPTION_ID })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
