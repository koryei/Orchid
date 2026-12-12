import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
    });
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

const EXPECTED_KEYS = [
  "GET /",
  "GET /{version}",
  "GET /accounts",
  "POST /accounts",
  "PUT /accounts",
  "POST /accounts/password",
  "GET /accounts/payment_methods",
  "POST /accounts/settings",
  "POST /accounts/sign_in",
  "PUT /accounts/update_password",
  "POST /addresses/places_autocomplete",
  "POST /addresses/places_details",
  "GET /catchement_areas",
  "GET /catchement_areas/{id}",
  "GET /credit_cards",
  "GET /credit_cards/{id}",
  "GET /products",
  "GET /products/{id}",
  "GET /promotional_codes",
  "POST /promotional_codes",
  "GET /rides?page={page}&per_page={per_page}",
  "POST /rides?page={page}&per_page={per_page}",
  "GET /rides/{id}",
  "GET /rides/{id}/cancel",
  "GET /rides/{id}/cancel_fees",
  "GET /rides/{id}/estimate",
  "POST /rides/{id}/reserve",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_KEYS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getApiRoot calls the root path and decodes Siren links", async () => {
    const { fetch, calls } = mockFetch(() => json({ links: { self: "https://api.ecota.co" } }));
    const client = new OrchidClient({ fetch });
    const doc = await client.getApiRoot();
    expect(doc.links?.self).toBe("https://api.ecota.co");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.ecota.co/v2/");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVersionEntryPoint interpolates the version path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ links: { rides: "https://api.ecota.co/v2/rides" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getVersionEntryPoint("v2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2");
  });

  test("signIn posts JSON body with content type", async () => {
    const payload = { user: { id: 18, auth_token: "abc" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.signIn({ email: "a@b.co", password: "secret" });
    expect(result.user?.auth_token).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "a@b.co", password: "secret" });
  });

  test("listRides renders page and per_page from the OpenAPI query template", async () => {
    const { fetch, calls } = mockFetch(() => json([{ ride: { id: 1 } }]));
    const client = new OrchidClient({ fetch });
    const rides = await client.listRides({ page: 2, perPage: 25 });
    expect(rides).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/rides");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("25");
  });

  test("createRide sends the ride payload and pagination query", async () => {
    const { fetch, calls } = mockFetch(() => json({ ride: { id: 378, status: "estimated" } }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createRide(
      {
        nb_passengers: 1,
        points: [
          { latitude: 50.6, longitude: 3.15, type_point: "start" },
          { latitude: 50.75, longitude: 3.18, type_point: "end" },
        ],
        passengers: [{ main: true, email: "p@example.com" }],
      },
      { page: 1, perPage: 10 }
    );
    expect(created.ride?.status).toBe("estimated");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("per_page")).toBe("10");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.points).toHaveLength(2);
    expect(body.passengers[0].main).toBe(true);
  });

  test("getCatchementArea encodes the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ type: "Feature", properties: { id: 1 } }));
    const client = new OrchidClient({ fetch });
    const feature = await client.getCatchementArea(1);
    expect(feature.properties?.id).toBe(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/catchement_areas/1");
  });

  test("buildUrl rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/rides/{id}")).toThrow("Missing path parameter: id");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProducts()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error: unknown = await client.getProduct(2).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRide(9)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCreditCards()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPaymentMethods({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/products")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listCreditCards()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards Accept-Language header when provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ user: { id: 18 } }));
    const client = new OrchidClient({ fetch });
    await client.getCurrentUser({ acceptLanguage: "en" });
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("get_api_root handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ links: { v2: "https://api.ecota.co/v2" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_api_root");
    if (!tool) {
      throw new Error("get_api_root tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ links: { v2: "https://api.ecota.co/v2" } }));
  });

  test("get_ride handler validates input types", async () => {
    const { fetch, calls } = mockFetch(() => json({ ride: { id: 7 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_ride", { id: "seven" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_ride", { id: 7 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/rides/7");
  });

  test("list_rides handler forwards pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("list_rides", { page: 3, per_page: 50 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("per_page")).toBe("50");
  });

  test("sign_in handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("sign_in", { email: "a@b.co", password: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("autocomplete_places handler enforces the minimum search length", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tooShort = await server.callTool("autocomplete_places", { search: "ab" });
    expect(tooShort.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_KEYS.length);
  });
});

describe("generated operation wrappers", () => {
  test("every account mutation hits its documented method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ user: { id: 1 } }));
    const client = new OrchidClient({ fetch });
    await client.createAccount({ email: "a@b.co", password: "x" });
    await client.updateUser({ first_name: "Ada" });
    await client.updatePassword({ password: "new", current_password: "old" });
    await client.forgetPassword({ email: "a@b.co" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v2/accounts",
      "PUT /v2/accounts",
      "PUT /v2/accounts/update_password",
      "POST /v2/accounts/password",
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ password: "new", current_password: "old" });
  });

  test("place lookups post their payload to the address endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.autocompletePlaces({ search: "Brussels", latitude: 50.8, longitude: 4.3 });
    await client.getPlaceDetails({ reference: "ref-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/addresses/places_autocomplete");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      search: "Brussels",
      latitude: 50.8,
      longitude: 4.3,
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2/addresses/places_details");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ reference: "ref-1" });
  });

  test("ride lifecycle helpers reuse the compact route table", async () => {
    const { fetch, calls } = mockFetch(() => json({ ride: { id: 3 } }));
    const client = new OrchidClient({ fetch });
    await client.getRide(3);
    await client.cancelRide(3);
    await client.getRideCancelFee(3);
    await client.estimateRide(3);
    await client.reserveRide(3, { booking_user_id: 7 });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v2/rides/3",
      "GET /v2/rides/3/cancel",
      "GET /v2/rides/3/cancel_fees",
      "GET /v2/rides/3/estimate",
      "POST /v2/rides/3/reserve",
    ]);
    expect(JSON.parse(calls[4]?.body ?? "{}")).toEqual({ booking_user_id: 7 });
  });

  test("collection helpers hit the read endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listCatchementAreas();
    await client.listPromotionalCodes();
    await client.listPaymentMethods();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/catchement_areas",
      "/v2/promotional_codes",
      "/v2/accounts/payment_methods",
    ]);
  });

  test("the paged ride template rejects a missing page parameter", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/rides?page={page}&per_page={per_page}", { page: 1 })).toThrow(
      "Missing query parameter: per_page"
    );
  });

  test("the paged ride template keeps literal query values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/rides?page={page}&per_page={per_page}&sort=desc", {
      page: 2,
      per_page: 5,
    });
    expect(url.searchParams.get("sort")).toBe("desc");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("extra query values skip empty, null and undefined entries", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/products", {}, { q: "ride", empty: "", nothing: null, missing: undefined });
    expect([...url.searchParams.keys()]).toEqual(["q"]);
  });

  test("operation ids are unique, derived from the route table", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("get_rides_id_cancel");
    expect(ids.every((id) => /^[a-z0-9_]+$/.test(id))).toBe(true);
  });
});

describe("error responses", () => {
  test("a 422 keeps the redacted validation body", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: 422, message: "invalid", errors: { email: ["is invalid"] } }, 422)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const error = await client.createAccount({ email: "bad" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(422);
      expect(error.message).toBe("HTTP 422 for POST /accounts");
      expect(error.body).toEqual({ code: 422, message: "invalid", errors: { email: ["is invalid"] } });
    }
  });

  test("a 500 without a JSON body surfaces the status text", async () => {
    const { fetch } = mockFetch(() => new Response("gateway down", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.updateSettings({ language: "fr" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("gateway down");
    }
  });

  test("an empty error body is reported as undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 404 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getCreditCard(8).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toBeUndefined();
    }
  });
});
