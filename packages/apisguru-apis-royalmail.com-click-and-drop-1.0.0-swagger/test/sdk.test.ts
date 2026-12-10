import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  formatOrderIdentifiers,
  type CreateOrderRequest,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const ORDER: CreateOrderRequest = {
  recipient: { address: { addressLine1: "1 High St", city: "London", countryCode: "GBR" } },
  orderDate: "2024-05-01T10:00:00Z",
  subtotal: 10,
  shippingCostCharged: 2.5,
  total: 12.5,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /orders",
      "POST /orders",
      "GET /orders/full",
      "PUT /orders/status",
      "DELETE /orders/{orderIdentifiers}",
      "GET /orders/{orderIdentifiers}",
      "GET /orders/{orderIdentifiers}/full",
      "GET /orders/{orderIdentifiers}/label",
      "GET /version",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("formats order identifiers as raw paths or typed lists", () => {
    expect(formatOrderIdentifiers("/1001;2345/")).toBe("/1001;2345/");
    expect(formatOrderIdentifiers(1001)).toBe("1001");
    expect(formatOrderIdentifiers([1001, "ref;1"])).toBe('1001;"ref%3B1"');
    expect(() => formatOrderIdentifiers([])).toThrow("must not be empty");
    expect(() => formatOrderIdentifiers("../secret")).toThrow("Path traversal");
  });
});

describe("OrchidClient", () => {
  test("getOrders forwards paging query params", async () => {
    const payload = { continuationToken: "next", orders: [{ orderIdentifier: 1, createdOn: "2024-05-01T10:00:00Z" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getOrders({
      pageSize: 25,
      startDateTime: "2024-05-01T00:00:00Z",
      endDateTime: "2024-05-02T00:00:00Z",
      continuationToken: "abc",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/orders");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("startDateTime")).toBe("2024-05-01T00:00:00Z");
    expect(url.searchParams.get("endDateTime")).toBe("2024-05-02T00:00:00Z");
    expect(url.searchParams.get("continuationToken")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrders posts a JSON body with the item list", async () => {
    const payload = {
      successCount: 1,
      errorsCount: 0,
      createdOrders: [{ orderIdentifier: 7, createdOn: "2024-05-01T10:00:00Z" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.createOrders({ items: [ORDER] });
    expect(result.successCount).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ items: [ORDER] });
  });

  test("getOrdersWithDetails hits the /orders/full path", async () => {
    const payload = { orders: [{ orderIdentifier: 1, orderLines: [], shippingDetails: { shippingCost: 1 } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getOrdersWithDetails({ pageSize: 5 });
    expect(result.orders).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/orders/full");
  });

  test("updateOrdersStatus sends a PUT with the status items", async () => {
    const payload = { updatedOrders: [{ orderIdentifier: 1, status: "despatched" }], errors: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.updateOrdersStatus({ items: [{ orderIdentifier: 1, status: "despatched" }] });
    expect(result.updatedOrders?.[0]?.status).toBe("despatched");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/orders/status");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ items: [{ orderIdentifier: 1, status: "despatched" }] });
  });

  test("deleteOrders uses the interpolated identifier path", async () => {
    const payload = { deletedOrders: [{ orderIdentifier: 1001 }], errors: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteOrders([1001, "ref"]);
    expect(result.deletedOrders).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(decodeURIComponent(new URL(calls[0]?.url ?? "").pathname)).toBe('/api/v1/orders/1001;"ref"');
  });

  test("getSpecificOrders and getSpecificOrdersWithDetails share the identifier path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/full") ? json([{ orderIdentifier: 2 }]) : json([{ orderIdentifier: 1 }])
    );
    const client = new OrchidClient({ fetch });
    const basic = await client.getSpecificOrders("1001;2345");
    const detailed = await client.getSpecificOrdersWithDetails("1001;2345");
    expect(basic[0]?.orderIdentifier).toBe(1);
    expect(detailed[0]?.orderIdentifier).toBe(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/orders/1001;2345");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v1/orders/1001;2345/full");
  });

  test("getOrdersLabel returns a PDF document with its content type", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const client = new OrchidClient({ fetch });
    const document = await client.getOrdersLabel("1001", { documentType: "postageLabel", includeCN: true });
    expect(document.contentType).toBe("application/pdf");
    expect([...document.bytes]).toEqual([37, 80, 68, 70]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/orders/1001/label");
    expect(url.searchParams.get("documentType")).toBe("postageLabel");
    expect(url.searchParams.get("includeCN")).toBe("true");
  });

  test("getVersion decodes the version resource", async () => {
    const payload = { release: "1.0.0", build: "42", commit: "abc123", releaseDate: "2024-01-01T00:00:00Z" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(await client.getVersion()).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/version");
  });

  test("omits undefined query parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/v1/" });
    await client.getOrders({ continuationToken: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/orders");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "rate limited" }, 429, { "Retry-After": "0" })
        : json({ releaseDate: "2024-01-01T00:00:00Z" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVersion()).resolves.toEqual({ releaseDate: "2024-01-01T00:00:00Z" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVersion().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOrders({ pageSize: 0 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVersion()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getVersion({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/version")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api/v1" });
    expect(client.buildUrl("/version").toString()).toBe("https://example.test/api/v1/version");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getVersion()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /orders",
      "POST /orders",
      "GET /orders/full",
      "PUT /orders/status",
      "DELETE /orders/{orderIdentifiers}",
      "GET /orders/{orderIdentifiers}",
      "GET /orders/{orderIdentifiers}/full",
      "GET /orders/{orderIdentifiers}/label",
      "GET /version",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_version handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ release: "1.0.0", releaseDate: "2024-01-01T00:00:00Z" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_version");
    if (!tool) {
      throw new Error("get_version tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      release: "1.0.0",
      releaseDate: "2024-01-01T00:00:00Z",
    });
  });

  test("get_orders handler validates input and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_orders", { pageSize: 500 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_orders", { pageSize: 10, continuationToken: "tok" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("continuationToken")).toBe("tok");
  });

  test("create_orders handler posts the validated order batch", async () => {
    const { fetch, calls } = mockFetch(() => json({ successCount: 1, errorsCount: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_orders", { items: [ORDER] });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").items).toHaveLength(1);
    const missingRecipient = await server.callTool("create_orders", {
      items: [{ orderDate: "2024-05-01T10:00:00Z" }],
    });
    expect(missingRecipient.isError).toBe(true);
  });

  test("get_orders_label handler returns the base64 PDF payload", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_orders_label", { orderIdentifiers: 1001, documentType: "despatchNote" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.contentType).toBe("application/pdf");
    expect(payload.base64).toBe("JVBERg==");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("documentType")).toBe("despatchNote");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_specific_orders", { orderIdentifiers: "1001" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
