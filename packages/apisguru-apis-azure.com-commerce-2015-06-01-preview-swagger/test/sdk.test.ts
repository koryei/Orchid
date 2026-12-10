import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  RATE_CARD_PATH,
  SDK_ENDPOINTS,
  USAGE_AGGREGATES_PATH,
  buildRateCardFilter,
  createClient,
  type FetchLike,
  type ResourceRateCardInfo,
  type UsageAggregationListResult,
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

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const RATE_CARD_FILTER =
  "OfferDurableId eq 'MS-AZR-0003P' and Currency eq 'USD' and Locale eq 'en-US' and RegionInfo eq 'US'";

const USAGE_PARAMS = {
  subscriptionId: SUBSCRIPTION_ID,
  reportedStartTime: "2017-08-01T00:00:00.00Z",
  reportedEndTime: "2017-08-02T00:00:00.00Z",
};

const RATE_CARD: ResourceRateCardInfo = {
  Currency: "USD",
  IsTaxIncluded: false,
  Locale: "en-US",
  Meters: [
    {
      EffectiveDate: "2017-09-01T00:00:00Z",
      IncludedQuantity: 0,
      MeterCategory: "Test Category",
      MeterId: "1d7518e5-bc2f-4a93-9057-1b3047856645",
      MeterName: "Test Meter",
      MeterRates: { "0": 1.99, "100": 0.99 },
      MeterRegion: "US West",
      MeterSubCategory: "Test Subcategory",
      MeterTags: ["Third Party"],
      Unit: "Hours",
    },
  ],
  OfferTerms: [],
};

const USAGE: UsageAggregationListResult = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce/UsageAggregates/1`,
      name: "1",
      type: "Microsoft.Commerce/UsageAggregates",
      properties: {
        infoFields: { project: "web" },
        instanceData: '{"meter":"compute"}',
        meterCategory: "Virtual Machines",
        meterId: "meter-1",
        meterName: "A1",
        meterRegion: "US West",
        meterSubCategory: "A Series",
        quantity: 1.5,
        subscriptionId: SUBSCRIPTION_ID,
        unit: "Hours",
        usageStartTime: "2017-08-01T00:00:00.00Z",
        usageEndTime: "2017-08-02T00:00:00.00Z",
      },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${RATE_CARD_PATH}`, `GET ${USAGE_AGGREGATES_PATH}`]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "RateCard_Get",
      "UsageAggregates_List",
    ]);
  });

  test("buildRateCardFilter composes the odata filter", () => {
    expect(
      buildRateCardFilter({
        OfferDurableId: "MS-AZR-0003P",
        Currency: "USD",
        Locale: "en-US",
        RegionInfo: "US",
      })
    ).toBe(RATE_CARD_FILTER);
  });
});

describe("OrchidClient", () => {
  test("rateCardGet sends $filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(RATE_CARD));
    const client = new OrchidClient({ fetch });
    const result = await client.rateCardGet({
      subscriptionId: SUBSCRIPTION_ID,
      filter: RATE_CARD_FILTER,
    });
    expect(result).toEqual(RATE_CARD);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce/RateCard`
    );
    expect(url.searchParams.get("$filter")).toBe(RATE_CARD_FILTER);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("usageAggregatesList forwards every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.usageAggregatesList({
      ...USAGE_PARAMS,
      showDetails: false,
      aggregationGranularity: "Hourly",
      continuationToken: "token-1",
    });
    expect(result).toEqual(USAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce/UsageAggregates`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("reportedStartTime")).toBe(USAGE_PARAMS.reportedStartTime);
    expect(url.searchParams.get("reportedEndTime")).toBe(USAGE_PARAMS.reportedEndTime);
    expect(url.searchParams.get("showDetails")).toBe("false");
    expect(url.searchParams.get("aggregationGranularity")).toBe("Hourly");
    expect(url.searchParams.get("continuationToken")).toBe("token-1");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(RATE_CARD));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.rateCardGet({ subscriptionId: SUBSCRIPTION_ID, filter: RATE_CARD_FILTER });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(RATE_CARD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.rateCardGet({ subscriptionId: SUBSCRIPTION_ID, filter: RATE_CARD_FILTER })
    ).resolves.toEqual(RATE_CARD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usageAggregatesList(USAGE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.rateCardGet({ subscriptionId: SUBSCRIPTION_ID, filter: RATE_CARD_FILTER })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usageAggregatesList(USAGE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() =>
      client.usageAggregatesList({ ...USAGE_PARAMS, subscriptionId: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.usageAggregatesList({ ...USAGE_PARAMS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildPath("/operations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch, calls } = mockFetch(() => json(RATE_CARD));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(
      injected.rateCardGet({ subscriptionId: SUBSCRIPTION_ID, filter: RATE_CARD_FILTER })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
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
      client.usageAggregatesList(USAGE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${RATE_CARD_PATH}`, `GET ${USAGE_AGGREGATES_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usage_aggregates_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usage_aggregates_list");
    if (!tool) {
      throw new Error("usage_aggregates_list tool missing");
    }
    const result = await tool.handler(USAGE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USAGE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Commerce/UsageAggregates`
    );
  });

  test("rate_card_get handler passes the odata filter through", async () => {
    const { fetch, calls } = mockFetch(() => json(RATE_CARD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "rate_card_get");
    if (!tool) {
      throw new Error("rate_card_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      filter: RATE_CARD_FILTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RATE_CARD));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe(RATE_CARD_FILTER);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("usage_aggregates_list", {
      subscriptionId: SUBSCRIPTION_ID,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("rate_card_get", {
      subscriptionId: SUBSCRIPTION_ID,
      filter: RATE_CARD_FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(RATE_CARD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("rate_card_get", {
      subscriptionId: SUBSCRIPTION_ID,
      filter: RATE_CARD_FILTER,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RATE_CARD));
  });
});
