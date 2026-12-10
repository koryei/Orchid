import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FraudLabsClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "../src/client.js";
import {
  FeedbackOrderInput,
  MCP_TOOLS,
  ScreenOrderInput,
  createFeedbackOrderTool,
  createScreenOrderTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SCREEN_RESPONSE = {
  is_country_match: "Y",
  is_high_risk_country: "N",
  distance_in_km: "12",
  distance_in_mile: "7",
  ip_country: "FR",
  ip_continent: "EU",
  ip_region: "Ile-de-France",
  ip_city: "Paris",
  ip_latitude: "48.8566",
  ip_longitude: "2.3522",
  ip_timezone: "Europe/Paris",
  ip_elevation: "35",
  ip_domain: "example.net",
  ip_mobile_mnc: "",
  ip_mobile_mcc: "",
  ip_mobile_brand: "",
  ip_netspeed: "Corporate",
  ip_isp_name: "Example ISP",
  ip_usage_type: "Commercial",
  is_free_email: "N",
  is_new_domain_name: "N",
  is_domain_exists: "Y",
  is_proxy_ip_address: "N",
  is_bin_found: "Y",
  is_bin_country_match: "Y",
  is_bin_name_match: "N",
  is_bin_phone_match: "N",
  is_bin_prepaid: "N",
  is_address_ship_forward: "NA",
  is_bill_ship_city_match: "Y",
  is_bill_ship_state_match: "Y",
  is_bill_ship_country_match: "Y",
  is_bill_ship_postal_match: "Y",
  is_ship_address_blacklist: "N",
  is_phone_blacklist: "N",
  is_ip_blacklist: "N",
  is_email_blacklist: "N",
  is_credit_card_blacklist: "N",
  is_device_blacklist: "N",
  is_user_blacklist: "N",
  is_high_risk_username_password: "N",
  is_export_controlled_country: "N",
  is_malware_exploit: "N",
  user_order_id: "ORDER-1001",
  user_order_memo: "First order",
  fraudlabspro_score: 42,
  fraudlabspro_distribution: 8,
  fraudlabspro_status: "REVIEW",
  fraudlabspro_id: "7FC0C1E1",
  fraudlabspro_version: "1.5.0",
  fraudlabspro_error_code: "",
  fraudlabspro_message: "",
  fraudlabspro_credits: "10",
};

const FEEDBACK_RESPONSE = {
  fraudlabspro_error_code: "",
  fraudlabspro_message: "",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover the spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(["POST /v1/order/feedback", "POST /v1/order/screen"]);

    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("screen_order")?.path).toBe("/v1/order/screen");
    expect(findTool("feedback_order")?.path).toBe("/v1/order/feedback");
  });
});

describe("FraudLabsClient", () => {
  test("screenOrder posts every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SCREEN_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.screenOrder({
      ip: "8.8.8.8",
      key: "secret-key",
      format: "json",
      first_name: "Ada",
      last_name: "Lovelace",
      bill_country: "FR",
      email: "ada@example.com",
      amount: 129.99,
      quantity: 2,
      currency: "EUR",
      payment_mode: "creditcard",
    });

    expect(result.fraudlabspro_status).toBe("REVIEW");
    expect(result.fraudlabspro_score).toBe(42);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.fraudlabspro.com");
    expect(url.pathname).toBe("/v1/order/screen");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("amount")).toBe("129.99");
    expect(url.searchParams.get("quantity")).toBe("2");
    expect(url.searchParams.get("payment_mode")).toBe("creditcard");
  });

  test("screenOrder omits undefined optional parameters", async () => {
    const mock = makeFetch([jsonResponse(SCREEN_RESPONSE)]);
    const client = new FraudLabsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.screenOrder({ ip: "1.1.1.1", key: "k" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.has("first_name")).toBe(false);
    expect(url.searchParams.has("amount")).toBe(false);
    expect(url.searchParams.get("ip")).toBe("1.1.1.1");
  });

  test("feedbackOrder sends id, key, action and notes", async () => {
    const mock = makeFetch([jsonResponse(FEEDBACK_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.feedbackOrder({
      id: "7FC0C1E1",
      key: "secret-key",
      action: "REJECT_BLACKLIST",
      notes: "Chargeback confirmed",
    });

    expect(result.fraudlabspro_message).toBe("");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/order/feedback");
    expect(url.searchParams.get("id")).toBe("7FC0C1E1");
    expect(url.searchParams.get("action")).toBe("REJECT_BLACKLIST");
    expect(url.searchParams.get("notes")).toBe("Chargeback confirmed");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SCREEN_RESPONSE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.screenOrder({ ip: "8.8.8.8", key: "k" });

    expect(result.fraudlabspro_id).toBe("7FC0C1E1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(FEEDBACK_RESPONSE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.feedbackOrder({ id: "X", key: "k", action: "APPROVE" });

    expect(result.fraudlabspro_error_code).toBe("");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.screenOrder({ ip: "8.8.8.8", key: "k" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.feedbackOrder({ id: "X", key: "k", action: "APPROVE" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SCREEN_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.screenOrder({ ip: "", key: "k" })).rejects.toThrow("ip is required");
    await expect(client.feedbackOrder({ id: "X", key: "", action: "APPROVE" })).rejects.toThrow(
      "key is required"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("URL hardening", () => {
  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/order/screen", {})).toThrow("Unsupported protocol");
  });

  test("keeps a base path prefix and encodes query values", () => {
    const url = new URL(buildUrl("https://proxy.test/fraud/", "/v1/order/screen", { notes: "a&b=c" }));
    expect(url.pathname).toBe("/fraud/v1/order/screen");
    expect(url.searchParams.get("notes")).toBe("a&b=c");
  });
});

describe("MCP tool handlers", () => {
  test("screen_order handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SCREEN_RESPONSE)]);
    const tool = createScreenOrderTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ip: "9.9.9.9", key: "k", user_order_id: "A-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.ip_country).toBe("FR");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip")).toBe("9.9.9.9");
    expect(url.searchParams.get("user_order_id")).toBe("A-1");
  });

  test("feedback_order handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(FEEDBACK_RESPONSE)]);
    const tool = createFeedbackOrderTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: "7FC0C1E1", key: "k", action: "APPROVE" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.fraudlabspro_error_code).toBe("");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject empty keys, invalid actions and unknown properties", () => {
    expect(ScreenOrderInput.safeParse({ ip: "8.8.8.8", key: "" }).success).toBe(false);
    expect(ScreenOrderInput.safeParse({ ip: "8.8.8.8", key: "k", surprise: true }).success).toBe(false);
    expect(FeedbackOrderInput.safeParse({ id: "X", key: "k", action: "MAYBE" }).success).toBe(false);
    expect(FeedbackOrderInput.safeParse({ id: "X", key: "k", action: "APPROVE", format: "yaml" }).success).toBe(
      false
    );
  });
});
