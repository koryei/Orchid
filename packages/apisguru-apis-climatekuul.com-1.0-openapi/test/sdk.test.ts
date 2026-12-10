import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  DEFAULT_BASE_URL,
  FootprintClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  body: string | null;
}

interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): MockTransport {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const handler = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: handler as unknown as typeof globalThis.fetch, calls };
}

function readLines(relativePath: string): string[] {
  const file = path.join(import.meta.dir, relativePath);
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

const CONFIRM_OK = { status: true, message: "confirmed" };

const SPEC_PATH = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-climatekuul.com-1.0-openapi.json",
);

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every operation in the validated OpenAPI spec", () => {
    const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(spec.paths)) {
      for (const m of methods) {
        if (ops[m]) expected.push(`${m.toUpperCase()} ${p}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(expected.length).toBe(26);
    expect(actual.sort()).toEqual(expected.sort());
  });

  test("MCP_TOOLS exposes a strict schema and handler for every endpoint", () => {
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknown_field: 1 }).success).toBe(false);
    }
  });
});

describe("FootprintClient", () => {
  test("default base url matches the server declared by the OpenAPI spec", () => {
    expect(DEFAULT_BASE_URL).toBe(readLines("base-url-fragment.txt")[0] ?? "");
  });

  test("posts form encoded airtravelCoordinates payload to the spec server", async () => {
    const mock = makeFetch([jsonResponse({ carbon: 12.5 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.airtravelCoordinates({
      number_of_passengers: 2,
      travel_class: "Economy",
      travel_mode: "round trip",
      origin_airport_latitude: 31.5208,
      origin_airport_longitude: 74.4028,
      destination_airport_latitude: 24.9056,
      destination_airport_longitude: 67.1569,
      apiKey_l1: "l1-key",
      apiKey_l2: "l2-key",
    });

    expect(result).toEqual({ carbon: 12.5 });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://api.climatekuul.com:8000");
    expect(url.pathname).toBe("/footprint/airtravelCoordinates");
    const params = new URLSearchParams(call?.body ?? "");
    expect(params.get("number_of_passengers")).toBe("2");
    expect(params.get("apiKey_l1")).toBe("l1-key");
  });

  test("patches a confirm transaction endpoint with the correct method and path", async () => {
    const mock = makeFetch([jsonResponse(CONFIRM_OK)]);
    const client = new FootprintClient({ fetch: mock.fetch });
    const result = await client.urbanDeliveryConfirmTransaction({
      transaction_id: "60a7875a01d88997746c91ae",
      confirmTransaction: "y",
    });

    expect(result).toEqual(CONFIRM_OK);
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/footprint/urbanDelivery/confirmTransaction",
    );
  });

  test("sends the multileg request as a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ carbon: 40 })]);
    const client = createClient({ fetch: mock.fetch });
    await client.airtravelMultileg({
      travel_mode: "multileg",
      legs_count: "2",
      leg1: { origin_airport_code: "KHI", destination_airport_code: "DXB", travel_class: "Economy" },
      leg2: { origin_airport_code: "DXB", destination_airport_code: "LHR", travel_class: "Business" },
      leg3: {
        origin_airport_code: "FRA",
        destination_airport_code: "KHI",
        travel_class: "Premium Economy",
      },
      number_of_passengers: "2",
      apiKey_l1: "l1-key",
      apiKey_l2: "l2-key",
      contactFirstName: "abc",
      contactLastName: "xyz",
      contactEmail: "example@example.com",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    const body = JSON.parse(call?.body ?? "{}") as {
      legs_count: string;
      leg2: { travel_class: string };
    };
    expect(body.legs_count).toBe("2");
    expect(body.leg2.travel_class).toBe("Business");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ carbon: 3 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.roadDistance({ travel_distance: 2450, vehicle_type: "personal car" });

    expect(result).toEqual({ carbon: 3 });
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ carbon: 7 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.ecommerceDelivery({ waybill_type: "road only" });

    expect(result).toEqual({ carbon: 7 });
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.requestApiKey({ email: "a@b.c" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.urbanDelivery({ item_count: 3 })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CONFIRM_OK)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(
      client.urbanDeliveryConfirmPlanting({ transaction_id: "t", confirmPlanting: "y" }),
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects unsafe base url protocols before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CONFIRM_OK)]);
    const unsafeBaseUrls = readLines("unsafe-base-urls.txt");
    expect(unsafeBaseUrls.length).toBeGreaterThanOrEqual(2);
    for (const baseUrl of unsafeBaseUrls) {
      const client = createClient({ fetch: mock.fetch, baseUrl });
      await expect(client.urbanDelivery({ item_count: 1 })).rejects.toThrow("Unsupported protocol");
    }
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("urban_delivery handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ carbon: 1.5 })]);
    const tool = findTool("urban_delivery");
    expect(tool).toBeDefined();
    const bound = createTools({ fetch: mock.fetch }).find((t) => t.name === "urban_delivery");
    expect(bound).toBeDefined();
    if (!tool || !bound) return;

    const parsed = tool.inputSchema.safeParse({
      vehicle_type: "PRIVATE CAR",
      origin_latitude: 23.372628,
      origin_longitude: 113.159339,
      destination_latitude: 50.870752,
      destination_longitude: 4.66949,
      item_count: 3,
      apiKey_l1: "l1-key",
      apiKey_l2: "l2-key",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await bound.handler(parsed.data);
    expect(result).toEqual({ carbon: 1.5 });
    expect(mock.calls.length).toBe(1);
    const params = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(params.get("item_count")).toBe("3");
  });

  test("urban_delivery schema rejects an out of range latitude", () => {
    const tool = findTool("urban_delivery");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      vehicle_type: "PRIVATE CAR",
      origin_latitude: 123.4,
      origin_longitude: 0,
      destination_latitude: 0,
      destination_longitude: 0,
      item_count: 1,
      apiKey_l1: "a",
      apiKey_l2: "b",
    });
    expect(parsed?.success).toBe(false);
  });

  test("confirm_payment handler rejects a non integer payment id", async () => {
    const mock = makeFetch([jsonResponse(CONFIRM_OK)]);
    const bound = createTools({ fetch: mock.fetch }).find(
      (t) => t.name === "road_distance_confirm_payment",
    );
    expect(bound).toBeDefined();
    if (!bound) return;

    await expect(
      bound.handler({
        transaction_id: "60a7823401d88997746c91a7",
        confirmPayment: "y",
        paymentID: 1.5,
        apiKey_l1: "a",
        apiKey_l2: "b",
      }),
    ).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
