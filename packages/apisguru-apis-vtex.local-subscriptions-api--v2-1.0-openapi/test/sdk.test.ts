import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SubscriptionsClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const settingsPayload = {
  slaOption: "NONE",
  defaultSla: null,
  isUsingV3: true,
  onMigrationProcess: false,
  executionHourInUtc: 9,
  workflowVersion: "1.1",
  deliveryChannels: ["delivery"],
  randomIdGeneration: false,
  isMultipleInstallmentsEnabledOnCreation: false,
  isMultipleInstallmentsEnabledOnUpdate: false,
  orderCustomDataAppId: null,
  postponeExpiration: false,
  manualPriceAllowed: false,
  useItemPriceFromOriginalOrder: false,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /settings");
    expect(keys).toContain("POST /settings");
    expect(keys).toContain("PATCH /subscriptions-group/{groupId}/cancel");
    expect(keys).toContain("POST /subscriptions-group/{groupid}/instances/{instanceId}/retry");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SubscriptionsClient", () => {
  test("getSettings sends credentials as VTEX headers", async () => {
    const { fetch, calls } = mockFetch(() => json(settingsPayload));
    const client = new SubscriptionsClient({ fetch, appKey: "key-1", appToken: "token-1" });
    const settings = await client.getSettings();
    expect(settings).toEqual(settingsPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vtex.local/settings");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("editSettings serialises the body as JSON with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json(settingsPayload));
    const client = createClient({ fetch });
    await client.editSettings(settingsPayload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(settingsPayload);
  });

  test("getReportStatusById encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "done" }));
    const client = new SubscriptionsClient({ fetch });
    const result = await client.getReportStatusById({ reportId: "a b/c" });
    expect(result).toEqual({ status: "done" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/report/reportStatus/a%20b%2Fc");
  });

  test("report endpoints forward the date interval as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SubscriptionsClient({ fetch });
    await client.requestReportByDate({ requesterEmail: "user@vtex.com.br", beginDate: 20190101, endDate: 20190701 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/report/subscriptionsByDate");
    expect(url.searchParams.get("requesterEmail")).toBe("user@vtex.com.br");
    expect(url.searchParams.get("beginDate")).toBe("20190101");
    expect(url.searchParams.get("endDate")).toBe("20190701");
  });

  test("retrySubscriptionByGroupId maps both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new SubscriptionsClient({ fetch });
    await client.retrySubscriptionByGroupId({ groupId: "7", instanceId: "42" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions-group/7/instances/42/retry");
  });

  test("getSubscriptionById targets the templated path with the given id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc" }));
    const client = new SubscriptionsClient({ fetch });
    const result = await client.getSubscriptionById({ subscriptionId: "abc" });
    expect(result).toEqual({ id: "abc" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/abc");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new SubscriptionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSubscriptionList()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SubscriptionsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSubscriptionList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new SubscriptionsClient({ fetch, maxRetries: 3 });
    await expect(client.getAllSubscriptionGroups()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SubscriptionsClient({ fetch, maxRetries: 0 });
    await expect(client.getConfigByGroupId({ groupId: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new SubscriptionsClient({ fetch, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(client.getSettings()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http(s) base URLs", () => {
    const client = new SubscriptionsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/settings")).toThrow("Unsupported protocol");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SubscriptionsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSubscriptionList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_settings handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(settingsPayload));
    const tools = createMcpTools(new SubscriptionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_settings");
    if (!tool) {
      throw new Error("get_settings tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(settingsPayload);
  });

  test("get_subscription_by_group_id validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new SubscriptionsClient({ fetch }));
    const invalid = await server.callTool("get_subscription_by_group_id", { groupId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_subscription_by_group_id", { groupId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_subscription_by_group_id forwards path params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ updated: true }));
    const server = createMcpServer(new SubscriptionsClient({ fetch }));
    const result = await server.callTool("update_subscription_by_group_id", {
      groupId: "9",
      status: "ACTIVE",
      isSkipped: false,
      metadata: [],
      item: [],
      plan: { frequency: { periodicity: "monthly", interval: 1 }, validity: { begin: "a", end: "b" }, type: "regular" },
      purchaseSettings: {
        purchaseDay: "1",
        paymentMethod: { paymentSystem: "1", paymentAccountId: "2" },
        seller: "s",
        salesChannel: "1",
        selectedSla: "normal",
        currencyCode: "BRL",
      },
      shippingAddress: {
        addressId: "1",
        street: "s",
        number: "1",
        complement: "",
        neighborhood: "n",
        city: "c",
        state: "RJ",
        country: "BRA",
        postalCode: "22204-004",
        reference: "",
        formattedAddress: "",
        additionalComponents: [],
        geoCoordinate: [0],
        receiverName: "r",
        addressType: "residential",
        addressName: "home",
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions-group/9");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.status).toBe("ACTIVE");
    expect(body.groupId).toBeUndefined();
  });

  test("insert_addresses_for_subscription sends an array body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new SubscriptionsClient({ fetch }));
    const result = await server.callTool("insert_addresses_for_subscription", {
      subscriptionId: "3",
      addresses: [
        {
          addressId: "1234567890",
          street: "Avenida do Estado",
          number: "1",
          complement: null,
          neighborhood: "Barra da Tijuca",
          city: "Rio de Janeiro",
          state: "RJ",
          country: "BRA",
          postalCode: "22204-004",
          reference: null,
          formattedAddress: null,
          additionalComponents: null,
          geoCoordinate: null,
          receiverName: "Fulano",
          addressType: "residential",
          addressName: "xt5353818181nhshs",
        },
      ],
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/3/addresses");
    expect(Array.isArray(JSON.parse(calls[0]?.body ?? "[]"))).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new SubscriptionsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
