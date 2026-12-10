import { describe, expect, test } from "bun:test";
import { ApiError, NetatmoClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
}

const SPEC_ENDPOINTS: Array<{ method: string; path: string }> = [
  { method: "GET", path: "/addwebhook" },
  { method: "POST", path: "/createnewschedule" },
  { method: "GET", path: "/devicelist" },
  { method: "GET", path: "/dropwebhook" },
  { method: "GET", path: "/getcamerapicture" },
  { method: "GET", path: "/geteventsuntil" },
  { method: "GET", path: "/gethomecoachsdata" },
  { method: "GET", path: "/gethomedata" },
  { method: "GET", path: "/getlasteventof" },
  { method: "GET", path: "/getmeasure" },
  { method: "GET", path: "/getnextevents" },
  { method: "GET", path: "/getpublicdata" },
  { method: "GET", path: "/getstationsdata" },
  { method: "GET", path: "/getthermostatsdata" },
  { method: "GET", path: "/getthermstate" },
  { method: "GET", path: "/getuser" },
  { method: "GET", path: "/partnerdevices" },
  { method: "POST", path: "/setpersonsaway" },
  { method: "POST", path: "/setpersonshome" },
  { method: "POST", path: "/setthermpoint" },
  { method: "POST", path: "/switchschedule" },
  { method: "POST", path: "/syncschedule" },
];

const OK = { status: "ok", time_exec: 0.01, time_server: 1_700_000_000 };

interface UserEnvelope {
  body?: { mail?: string };
}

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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(SPEC_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const endpoint of SPEC_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const endpoint of SPEC_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("NetatmoClient", () => {
  test("getstationsdata builds the query against the api base path", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: { devices: [], user: { mail: "a@b.c" } } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getstationsdata({ deviceId: "aa:bb", getFavorites: true });

    expect(result.body?.user?.mail).toBe("a@b.c");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.netatmo.net");
    expect(url.pathname).toBe("/api/getstationsdata");
    expect(url.searchParams.get("device_id")).toBe("aa:bb");
    expect(url.searchParams.get("get_favorites")).toBe("true");
  });

  test("getmeasure serialises array parameters as comma separated values", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: [{ beg_time: 1, step_time: 3600, value: [[18.3]] }] })]);
    const client = new NetatmoClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getmeasure({
      deviceId: "dev",
      scale: "1hour",
      type: ["Temperature", "Humidity"],
      dateEnd: "last",
      limit: 10,
    });

    expect(result.body?.[0]?.value?.[0]?.[0]).toBe(18.3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("type")).toBe("Temperature,Humidity");
    expect(url.searchParams.get("scale")).toBe("1hour");
    expect(url.searchParams.get("date_end")).toBe("last");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("module_id")).toBeNull();
  });

  test("syncschedule posts the thermostat program as a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: "ok" })]);
    const client = createClient({ fetch: mock.fetch });
    const program = { name: "Winter", zones: [{ id: 1, name: "Salon", temp: 19.5, type: 1 }] };
    const result = await client.syncschedule({ deviceId: "relay", moduleId: "therm", program });

    expect(result.body).toBe("ok");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(program);
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("device_id")).toBe("relay");
    expect(url.searchParams.get("module_id")).toBe("therm");
  });

  test("setthermpoint forwards the setpoint mode and temperature", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: "ok" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.setthermpoint({
      deviceId: "relay",
      moduleId: "therm",
      setpointMode: "manual",
      setpointTemp: 20.5,
      setpointEndtime: 1_700_000_000,
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("setpoint_mode")).toBe("manual");
    expect(url.searchParams.get("setpoint_temp")).toBe("20.5");
    expect(url.searchParams.get("setpoint_endtime")).toBe("1700000000");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ ...OK, body: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.partnerdevices();

    expect(result.body).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ ...OK, body: "ok" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.dropwebhook({ appType: "app_camera" });

    expect(result.status).toBe("ok");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getuser()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getuser()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an unsupported base url protocol", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getuser()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in caller supplied headers", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getuser()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_user handler calls the SDK and returns the envelope", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: { mail: "user@example.com" } })]);
    const entry = createTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "get_user");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await entry.handler(parsed.data)) as UserEnvelope;
    expect(result.body?.mail).toBe("user@example.com");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/getuser");
  });

  test("get_measure handler validates input and forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: [] })]);
    const entry = createTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "get_measure");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ deviceId: "dev", scale: "max", type: ["Temperature"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("device_id")).toBe("dev");
    expect(url.searchParams.get("scale")).toBe("max");
    expect(url.searchParams.get("type")).toBe("Temperature");
  });

  test("get_measure schema rejects an unknown scale", () => {
    const entry = findTool("get_measure");
    expect(entry).toBeDefined();
    if (!entry) return;
    const parsed = entry.inputSchema.safeParse({ deviceId: "dev", scale: "2years", type: ["Temperature"] });
    expect(parsed.success).toBe(false);
  });

  test("sync_schedule schema rejects unknown properties", () => {
    const entry = findTool("sync_schedule");
    expect(entry).toBeDefined();
    if (!entry) return;
    const parsed = entry.inputSchema.safeParse({
      deviceId: "relay",
      moduleId: "therm",
      program: {},
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });

  test("add_webhook schema requires a valid url", () => {
    const entry = findTool("add_webhook");
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(entry.inputSchema.safeParse({ url: "not-a-url", appType: "app_camera" }).success).toBe(false);
    expect(entry.inputSchema.safeParse({ url: "https://hook.example.com/cb", appType: "app_camera" }).success).toBe(
      true
    );
  });

  test("set_therm_point handler posts the setpoint query", async () => {
    const mock = makeFetch([jsonResponse({ ...OK, body: "ok" })]);
    const entry = createTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "set_therm_point");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      deviceId: "relay",
      moduleId: "therm",
      setpointMode: "away",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/api/setthermpoint");
    expect(url.searchParams.get("setpoint_mode")).toBe("away");
  });
});
