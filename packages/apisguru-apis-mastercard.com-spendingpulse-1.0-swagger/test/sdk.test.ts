import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const gasWeeklyPayload = {
  GasWeeklyList: {
    Count: "1",
    Message: "Success",
    GasWeeklyArray: {
      GasWeeklyRecord: [{ Country: "US", PADDCode: "NE", WeekEndDate: "6/12/2015" }],
    },
  },
};

const parametersPayload = {
  ParameterList: {
    Count: "1",
    Message: "Success",
    ParameterArray: { Parameter: [{ Country: "US", Period: "Weekly", Sector: "Gas" }] },
  },
};

const spendingPulsePayload = {
  SpendingPulseList: {
    Count: "1",
    Message: "Success",
    SpendingPulseArray: {
      SpendingPulseRecord: [{ Country: "US", Sector: "sectorA", SalesValueIndex: "5" }],
    },
  },
};

const subscriptionPayload = {
  SubscriptionList: {
    Count: "2",
    Message: "Success",
    SubscriptionArray: {
      Subscription: [
        { Country: "US", ReportType: "reportA", Period: "Weekly" },
        { Country: "US", ReportType: "Gas", Period: "Monthly" },
      ],
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /gasweekly",
      "GET /parameters",
      "GET /spendingpulse",
      "GET /subscription",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGasWeekly decodes the gasoline envelope and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json(gasWeeklyPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getGasWeekly({ CurrentRow: "1", Offset: "25" });
    expect(result.GasWeeklyList?.GasWeeklyArray?.GasWeeklyRecord?.[0]?.PADDCode).toBe("NE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mastercard.com");
    expect(url.pathname).toBe("/spendingpulse/v1/spulse.svc/gasweekly");
    expect(url.searchParams.get("CurrentRow")).toBe("1");
    expect(url.searchParams.get("Offset")).toBe("25");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getParameters omits unset paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(parametersPayload));
    const client = createClient({ fetch });
    const result = await client.getParameters();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/spendingpulse/v1/spulse.svc/parameters");
    expect(url.search).toBe("");
    expect(result.ParameterList?.ParameterArray?.Parameter?.[0]?.Sector).toBe("Gas");
  });

  test("getSpendingPulse forwards every documented filter", async () => {
    const { fetch, calls } = mockFetch(() => json(spendingPulsePayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getSpendingPulse({
      CurrentRow: "1",
      Offset: "2",
      ProductLine: "Weekly Sales",
      PublicationCoveragePeriod: "March 2015",
      Country: "US",
      ReportType: "reportA",
      Period: "Weekly",
      Sector: "sectorA",
      Ecomm: "Y",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/spendingpulse/v1/spulse.svc/spendingpulse");
    expect(url.searchParams.get("ProductLine")).toBe("Weekly Sales");
    expect(url.searchParams.get("PublicationCoveragePeriod")).toBe("March 2015");
    expect(url.searchParams.get("Country")).toBe("US");
    expect(url.searchParams.get("ReportType")).toBe("reportA");
    expect(url.searchParams.get("Period")).toBe("Weekly");
    expect(url.searchParams.get("Sector")).toBe("sectorA");
    expect(url.searchParams.get("Ecomm")).toBe("Y");
    expect(result.SpendingPulseList?.Count).toBe("1");
  });

  test("getSubscription returns the subscription list from a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(subscriptionPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/spulse/" });
    const result = await client.getSubscription({ Offset: "25" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/spulse/subscription");
    expect(url.searchParams.get("Offset")).toBe("25");
    expect(result.SubscriptionList?.SubscriptionArray?.Subscription).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Errors: {} }, 429, { "Retry-After": "0" }) : json(subscriptionPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSubscription()).resolves.toEqual(subscriptionPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const body = { Errors: { Error: [{ ReasonCode: "SERVICE_UNAVAILABLE" }] } };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGasWeekly().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: {} }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getParameters()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSpendingPulse()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSubscription({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscription")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injecting.getParameters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /gasweekly", "GET /parameters", "GET /spendingpulse", "GET /subscription"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(subscriptionPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_subscription");
    if (!tool) {
      throw new Error("get_subscription tool missing");
    }
    const result = await tool.handler({ Offset: "25" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").SubscriptionList.Count).toBe("2");
  });

  test("get_spending_pulse handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Errors: {} }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_spending_pulse", { Offset: 25 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_spending_pulse", { Sector: "sectorA" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toBe("apisguru-apis-mastercard.com-spendingpulse-1.0-swagger");
  });
});
