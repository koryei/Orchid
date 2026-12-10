import { describe, expect, test } from "bun:test";
import {
  AMADEUS_MEDIA_TYPE,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": AMADEUS_MEDIA_TYPE, ...headers },
  });
}

const orderPayload = {
  data: {
    type: "flight-order",
    flightOffers: [{ id: "1", type: "flight-offer", source: "GDS" as const }],
    travelers: [{ id: "1", name: { firstName: "JORGE", lastName: "GONZALES" } }],
  },
};

const orderResponse = {
  data: {
    id: "MlpZVkFMfFdBVFNPTnwyMDE1LTExLTAy",
    type: "flight-order",
    queuingOfficeId: "NCE1A0950",
    associatedRecords: [{ reference: "2ZYVAL", flightOfferId: "1" }],
  },
  dictionaries: { locations: { MAD: { cityCode: "MAD", countryCode: "ES" } } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /booking/flight-orders"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("createFligtOrders");
  });
});

describe("OrchidClient", () => {
  test("createFlightOrders posts the order body and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(orderResponse, 201));
    const client = new OrchidClient({ fetch, accessToken: "client-token" });
    const result = await client.createFlightOrders({ body: orderPayload });
    expect(result.data.id).toBe("MlpZVkFMfFdBVFNPTnwyMDE1LTExLTAy");
    expect(result.dictionaries?.locations?.MAD?.countryCode).toBe("ES");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://test.api.amadeus.com/v1/booking/flight-orders");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe(AMADEUS_MEDIA_TYPE);
    expect(calls[0]?.headers.get("Content-Type")).toBe(AMADEUS_MEDIA_TYPE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(orderPayload);
  });

  test("per-call access token overrides the client token", async () => {
    const { fetch, calls } = mockFetch(() => json(orderResponse, 201));
    const client = createClient({ fetch, accessToken: "client-token" });
    await client.createFlightOrders({ body: orderPayload, accessToken: "call-token" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer call-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: 429 }] }, 429, { "Retry-After": "0" }) : json(orderResponse, 201)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createFlightOrders({ body: orderPayload })).resolves.toMatchObject({
      data: { type: "flight-order" },
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ title: "down" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createFlightOrders({ body: orderPayload }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ title: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 validation errors", async () => {
    const errors = { errors: [{ code: 477, title: "INVALID FORMAT", status: 400 }] };
    const { fetch, calls } = mockFetch(() => json(errors, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.createFlightOrders({ body: orderPayload }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual(errors);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 201 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createFlightOrders({ body: orderPayload })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.createFlightOrders({ body: orderPayload, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/booking/flight-orders")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(orderResponse, 201));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.createFlightOrders({ body: orderPayload })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("buildUrl keeps same-origin paths and appends query params", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/booking/flight-orders", { page: 1, empty: "" });
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/booking/flight-orders");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.has("empty")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /booking/flight-orders"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.operationId).toBe("createFligtOrders");
    }
  });

  test("create_flight_orders handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(orderResponse, 201));
    const tools = createMcpTools(new OrchidClient({ fetch, accessToken: "tool-token" }));
    const tool = tools.find((entry) => entry.name === "create_flight_orders");
    if (!tool) {
      throw new Error("create_flight_orders tool missing");
    }
    const result = await tool.handler(orderPayload);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data.id).toBe(orderResponse.data.id);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tool-token");
  });

  test("handler rejects invalid payloads before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json(orderResponse, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_flight_orders", {
      data: { type: "flight-order", flightOffers: [] },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 37200 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_flight_orders", orderPayload);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({}, 201)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(MCP_SERVER.name).toBe(
      "apisguru-apis-amadeus.com-amadeus-flight-create-orders-1.9.0-swagger"
    );
  });
});
