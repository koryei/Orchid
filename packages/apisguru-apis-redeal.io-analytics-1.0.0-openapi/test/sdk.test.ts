import { describe, expect, test } from "bun:test";
import {
  AnalyticsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { GetEventsInput, MCP_TOOLS, createGetEventsTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE_EVENT = {
  agent: "Mozilla/5.0 (iPhone) Safari/604.1",
  browsertype: "Safari",
  channel: "Whatsapp",
  click: "Minimize",
  clicks: 1,
  code: "PROMO",
  company: "a89d82faf093c43c9c28659d",
  contact: "MailChimp",
  cost: 1.1,
  costcurrency: "EUR",
  currency: "EUR",
  deal: "afe76fe60defa9000288e4ff",
  "deal name": "My deal",
  delay: 473,
  denyreason: "Deal is expired",
  device: "a75984d7a1d1a4379",
  devicetype: "Mobile",
  email: "a89d82faf093c43c9c28659d",
  emailaddrsha256: "cc63f389e0957aeacc9db39b8a0c2e7792aae3eb76af8909d30d9eab1f7309ac",
  flow: "afe76fe60defa9000288e4ff",
  flowstep: "FriendImpression",
  flowtype: "Start",
  impression: "Widget",
  ip: "0.0.0.0",
  latitude: "51.4353",
  longitude: "-0.3096",
  optin: "Redeal",
  os: "iOS",
  resolution: "360x760",
  revenue: 10.5,
  role: "Ambassador",
  session: "a909d7aff093c4423ccee7cc",
  site: "a909d7aff093c4423ccee7cc",
  "site name": "My site",
  timestamp: "2016-08-29T09:12:33.001Z",
  total: 12.6,
  user: "a909d7aff093c4423ccee7cc",
  userlanguage: "de-DE",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /events", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/events");
    expect(endpoint?.operationId).toBe("getEvents");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/events");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_events")?.path).toBe("/events");
  });
});

describe("AnalyticsClient", () => {
  test("sends filter and pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse([SAMPLE_EVENT])]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEvents({
      company: "company-1",
      site: "site-1",
      deal: "deal-1",
      type: "clicks",
      nexttoken: "token-1",
      queryexecutionid: "exec-1",
    });

    expect(result.length).toBe(1);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://analytics.redeal.io");
    expect(url.pathname).toBe("/api/1.0.0/events");
    expect(url.searchParams.get("company")).toBe("company-1");
    expect(url.searchParams.get("site")).toBe("site-1");
    expect(url.searchParams.get("deal")).toBe("deal-1");
    expect(url.searchParams.get("type")).toBe("clicks");
    expect(url.searchParams.get("nexttoken")).toBe("token-1");
    expect(url.searchParams.get("queryexecutionid")).toBe("exec-1");
  });

  test("parses the full event record payload", async () => {
    const mock = makeFetch([jsonResponse([SAMPLE_EVENT])]);
    const client = new AnalyticsClient({ fetch: mock.fetch, baseUrl: "https://example.test/api/1.0.0" });
    const records = await client.getEvents();

    const record = records[0];
    expect(record?.deal).toBe("afe76fe60defa9000288e4ff");
    expect(record?.["deal name"]).toBe("My deal");
    expect(record?.["site name"]).toBe("My site");
    expect(record?.revenue).toBe(10.5);
    expect(record?.costcurrency).toBe("EUR");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/api/1.0.0/events");
  });

  test("omits empty query parameters", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });
    await client.getEvents({ company: "", site: undefined });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([SAMPLE_EVENT]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getEvents({ type: "all" });

    expect(result.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse([SAMPLE_EVENT]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getEvents();

    expect(result[0]?.session).toBe("a909d7aff093c4423ccee7cc");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad input parameter" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getEvents({ type: "clicks" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getEvents()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getEvents()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_events handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([SAMPLE_EVENT])]);
    const tool = createGetEventsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ deal: "deal-42", type: "contacts" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.channel).toBe("Whatsapp");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("deal")).toBe("deal-42");
    expect(url.searchParams.get("type")).toBe("contacts");
  });

  test("get_events schema rejects an unknown record type", () => {
    const parsed = GetEventsInput.safeParse({ type: "impressions" });
    expect(parsed.success).toBe(false);
  });

  test("get_events schema rejects unknown properties", () => {
    const parsed = GetEventsInput.safeParse({ company: "c", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
