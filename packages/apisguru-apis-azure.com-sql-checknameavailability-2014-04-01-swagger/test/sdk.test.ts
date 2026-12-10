import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityResponse,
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
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const AVAILABLE: CheckNameAvailabilityResponse = { available: true, name: "server1" };

const ALREADY_EXISTS: CheckNameAvailabilityResponse = {
  available: false,
  message: "Specified server name is already used",
  name: "server1",
  reason: "AlreadyExists",
};

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";

const CHECK_BODY = { name: "server1", type: "Microsoft.Sql/servers" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Sql/checkNameAvailability",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("serversCheckNameAvailability posts the body with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch });
    const result = await client.serversCheckNameAvailability({
      subscriptionId: SUBSCRIPTION,
      body: CHECK_BODY,
    });

    expect(result).toEqual(AVAILABLE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Sql/checkNameAvailability`
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(CHECK_BODY);
  });

  test("returns the AlreadyExists response and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ALREADY_EXISTS));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.serversCheckNameAvailability({
      subscriptionId: SUBSCRIPTION,
      body: CHECK_BODY,
      apiVersion: "2014-04-01",
    });

    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("encodes the subscription id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch });
    await client.serversCheckNameAvailability({ subscriptionId: "sub id", body: CHECK_BODY });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Sql/checkNameAvailability"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(AVAILABLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.serversCheckNameAvailability({ subscriptionId: SUBSCRIPTION, body: CHECK_BODY })
    ).resolves.toEqual(AVAILABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .serversCheckNameAvailability({ subscriptionId: SUBSCRIPTION, body: CHECK_BODY })
      .catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.serversCheckNameAvailability({ subscriptionId: SUBSCRIPTION, body: CHECK_BODY })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.serversCheckNameAvailability({ subscriptionId: SUBSCRIPTION, body: CHECK_BODY })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.checkNameAvailabilityPath("")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "evil\r\nInjected: 1" } });
    await expect(
      client.serversCheckNameAvailability({ subscriptionId: SUBSCRIPTION, body: CHECK_BODY })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
      client.serversCheckNameAvailability(
        { subscriptionId: SUBSCRIPTION, body: CHECK_BODY },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Sql/checkNameAvailability",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and serializes the response", async () => {
    const { fetch } = mockFetch(() => json(AVAILABLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "servers_check_name_availability");
    if (!tool) {
      throw new Error("servers_check_name_availability tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, body: CHECK_BODY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("servers_check_name_availability", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const failure = await server.callTool("servers_check_name_availability", {
      subscriptionId: SUBSCRIPTION,
      body: CHECK_BODY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and rejects unknown tool names", async () => {
    const { fetch } = mockFetch(() => json(ALREADY_EXISTS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("servers_check_name_availability", {
      subscriptionId: SUBSCRIPTION,
      body: CHECK_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ALREADY_EXISTS));

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
