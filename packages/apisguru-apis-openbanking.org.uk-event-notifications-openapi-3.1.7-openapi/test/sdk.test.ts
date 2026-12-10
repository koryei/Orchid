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

function accepted(headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 202, headers });
}

function problem(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const JWT = "eyJhbGciOiJQUzI1NiJ9.eyJpc3MiOiJ0cHAifQ.signature";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /event-notifications"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createEventNotification posts the JWT body with FAPI headers", async () => {
    const { fetch, calls } = mockFetch(() => accepted());
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.createEventNotification({
      eventNotification: JWT,
      fapiFinancialId: "0015800000jf7A4",
      fapiInteractionId: "8d5b1c2e-5f4a-4d3b-9a7e-2c1d0e9f8b7a",
    });
    expect(result).toEqual({ status: 202, accepted: true });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://openbanking.org.uk/event-notifications");
    expect(call.body).toBe(JWT);
    expect(call.headers.get("Content-Type")).toBe("application/jwt");
    expect(call.headers.get("x-fapi-financial-id")).toBe("0015800000jf7A4");
    expect(call.headers.get("x-fapi-interaction-id")).toBe("8d5b1c2e-5f4a-4d3b-9a7e-2c1d0e9f8b7a");
    expect(call.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("omits the interaction id header when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => accepted());
    const client = createClient({ fetch, baseUrl: "https://aspsp.example.test/open-banking/v3.1/" });
    await client.createEventNotification({ eventNotification: JWT, fapiFinancialId: "ASPSP-1" });
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.url).toBe("https://aspsp.example.test/open-banking/v3.1/event-notifications");
    expect(call.headers.get("x-fapi-interaction-id")).toBeNull();
    expect(call.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? problem(429, { message: "slow down" }, { "Retry-After": "0" }) : accepted()
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createEventNotification({
      eventNotification: JWT,
      fapiFinancialId: "ASPSP-1",
    });
    expect(result.accepted).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => problem(503, { message: "down" }));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .createEventNotification({ eventNotification: JWT, fapiFinancialId: "ASPSP-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => problem(400, { message: "bad jwt" }));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.createEventNotification({ eventNotification: JWT, fapiFinancialId: "ASPSP-1" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => accepted());
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.createEventNotification({
        eventNotification: JWT,
        fapiFinancialId: "ASPSP\r\nX-Injected: 1",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
      client.createEventNotification(
        { eventNotification: JWT, fapiFinancialId: "ASPSP-1" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/event-notifications")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /event-notifications"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ eventNotification: JWT }).success).toBe(false);
    }
  });

  test("create_event_notification handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => accepted());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_event_notification");
    if (!tool) {
      throw new Error("create_event_notification tool missing");
    }
    const result = await tool.handler({ eventNotification: JWT, fapiFinancialId: "ASPSP-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ status: 202, accepted: true }));
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => problem(401, { message: "bad token" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_event_notification", { eventNotification: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_event_notification", {
      eventNotification: JWT,
      fapiFinancialId: "ASPSP-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => accepted()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
