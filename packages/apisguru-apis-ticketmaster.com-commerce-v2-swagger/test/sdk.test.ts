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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const OFFERING = {
  offers: [{ id: "offer-1", type: "offer", attributes: { currency: "USD", rank: 1 } }],
  limits: { min: 1, max: 8 },
  metadata: { accessibleSeatingEnabled: false },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /commerce/v2/events/{eventId}/offers",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEventOffers hits the templated path and forwards auth params", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERING));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    const result = await client.getEventOffers({ eventId: "1F0001" });
    expect(result).toEqual(OFFERING);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.ticketmaster.com");
    expect(url.pathname).toBe("/commerce/v2/events/1F0001/offers");
    expect(url.searchParams.get("api-key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEventOffers encodes the event id and sends header and body overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERING));
    const client = new OrchidClient({ fetch, baseUrl: "https://commerce.test/api/" });
    await client.getEventOffers({
      eventId: "1F/0001",
      apiKey: "call-key",
      accessToken: "call-token",
      sslCertUid: "cert-uid",
      accessTokenHeader: "header-token",
      displayId: "hidden-offer",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/commerce/v2/events/1F%2F0001/offers");
    expect(url.searchParams.get("api-key")).toBe("call-key");
    expect(url.searchParams.get("access_token")).toBe("call-token");
    expect(calls[0]?.headers.get("X-SSL-CERT-UID")).toBe("cert-uid");
    expect(calls[0]?.headers.get("X-TM-ACCESS-TOKEN")).toBe("header-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("\"hidden-offer\"");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OFFERING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEventOffers({ eventId: "1F0001" })).resolves.toEqual(OFFERING);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEventOffers({ eventId: "1F0001" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getEventOffers({ eventId: "1F0001" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEventOffers({ eventId: "1F0001" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getEventOffers({ eventId: "1F0001" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, path traversal and missing event ids", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/commerce/v2/offers")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/commerce/../secrets")).toThrow("Path traversal rejected");
    await expect(safe.getEventOffers({ eventId: "" })).rejects.toThrow("eventId is required");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ eventId: "1F0001" }).success).toBe(true);
    }
  });

  test("get_event_offers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OFFERING));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_event_offers");
    if (!tool) {
      throw new Error("get_event_offers tool missing");
    }
    const result = await tool.handler({ eventId: "1F0001", apiKey: "k" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OFFERING));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-key")).toBe("k");
  });

  test("get_event_offers validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_event_offers", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_event_offers", { eventId: "1F0001" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
