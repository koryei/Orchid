import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LinkCreateRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const LINK_ID = "HUENJ5FY124QHUENJ5FY124QHUENJ5FY";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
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

const createBody: LinkCreateRequest = {
  accountId: "12345",
  currency: "EUR",
  merchantId: "12345",
  mode: "test",
  portalId: "1234567",
  reference: "payment_1",
  shoppingCart: [{ number: "73883HFJ", price: 1999, quantity: 1, type: "goods" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/payment-links",
      "POST /v1/payment-links",
      "GET /v1/payment-links/{linkId}",
      "PUT /v1/payment-links/{linkId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPaymentLinks forwards required query parameters and pagination", async () => {
    const page = { content: [{ id: LINK_ID }], totalElements: 1, number: 0 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, authorization: "hmac-credential" });
    const result = await client.getPaymentLinks({
      merchantId: "12345",
      accountId: "12345",
      portalId: "1234567",
      mode: "test",
      page: 2,
      limit: 10,
    });
    expect(result).toEqual(page);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://onelink.pay1.de");
    expect(url.pathname).toBe("/api/v1/payment-links");
    expect(url.searchParams.get("merchantId")).toBe("12345");
    expect(url.searchParams.get("accountId")).toBe("12345");
    expect(url.searchParams.get("portalId")).toBe("1234567");
    expect(url.searchParams.get("mode")).toBe("test");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("hmac-credential");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createPaymentLink posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LINK_ID, status: "created" }));
    const client = createClient({ fetch });
    const created = await client.createPaymentLink(createBody);
    expect(created.id).toBe(LINK_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(createBody);
  });

  test("getPaymentLink encodes the link id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LINK_ID, mode: "live" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const link = await client.getPaymentLink(LINK_ID);
    expect(link.mode).toBe("live");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/api/v1/payment-links/${LINK_ID}`);
  });

  test("updatePaymentLink sends PUT with the replacement payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: LINK_ID, active: false }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updatePaymentLink(LINK_ID, { ...createBody, active: false });
    expect(updated.active).toBe(false);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").active).toBe(false);
  });

  test("rejects a link id outside the PAYONE alphabet before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getPaymentLink("short")).rejects.toThrow("Invalid linkId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: LINK_ID })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPaymentLink(LINK_ID)).resolves.toEqual({ id: LINK_ID });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createPaymentLink(createBody).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPaymentLink(LINK_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPaymentLink(LINK_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPaymentLink(LINK_ID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/payment-links")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.getPaymentLink(LINK_ID)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/payment-links",
      "POST /v1/payment-links",
      "GET /v1/payment-links/{linkId}",
      "PUT /v1/payment-links/{linkId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_payment_links handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ content: [], totalElements: 0 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_payment_links");
    if (!tool) {
      throw new Error("list_payment_links tool missing");
    }
    const result = await tool.handler({
      merchantId: "12345",
      accountId: "12345",
      portalId: "1234567",
      mode: "live",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"content\":[],\"totalElements\":0}");
  });

  test("create_payment_link validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_payment_link", {
      body: { ...createBody, shoppingCart: [] },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_payment_link", { body: createBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_payment_link and update_payment_link route to the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${LINK_ID}`) ? json({ id: LINK_ID, reference: "payment_1" }) : json({})
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const fetched = await server.callTool("get_payment_link", { linkId: LINK_ID });
    expect(fetched.isError).toBeUndefined();
    const updated = await server.callTool("update_payment_link", {
      linkId: LINK_ID,
      body: createBody,
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
  });

  test("get_payment_link rejects ids outside the PAYONE alphabet", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("get_payment_link", { linkId: "nope" });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
