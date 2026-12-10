import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const statusPayload = {
  recipient: "example@example.com",
  subscriptionStatuses: [
    {
      description: "Receive timely updates with the latest blog posts.",
      id: "7148714",
      name: "Default HubSpot Blog Subscription",
      sourceOfStatus: "SUBSCRIPTION_STATUS",
      status: "SUBSCRIBED",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /communication-preferences/v3/definitions",
      "GET /communication-preferences/v3/status/email/{emailAddress}",
      "POST /communication-preferences/v3/subscribe",
      "POST /communication-preferences/v3/unsubscribe",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDefinitions hits the definitions path and decodes JSON", async () => {
    const payload = {
      subscriptionDefinitions: [
        {
          createdAt: "2019-08-05T13:01:15.875Z",
          description: "Receive timely updates with the latest blog posts.",
          id: "1805677",
          isActive: true,
          isDefault: false,
          isInternal: false,
          name: "Default HubSpot Blog Subscription",
          updatedAt: "2019-08-05T13:01:15.875Z",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getDefinitions();
    expect(result.subscriptionDefinitions).toHaveLength(1);
    expect(result.subscriptionDefinitions[0]?.id).toBe("1805677");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.hubapi.com/communication-preferences/v3/definitions");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEmailStatus encodes the email address into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(statusPayload));
    const client = createClient({ fetch });
    const result = await client.getEmailStatus("example+tag@example.com");
    expect(result.recipient).toBe("example@example.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/communication-preferences/v3/status/email/example%2Btag%40example.com");
  });

  test("rejects path traversal in the email path parameter", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getEmailStatus("../../admin")).toThrow("Unsafe path parameter");
  });

  test("subscribe posts the JSON body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "7148714", name: "Blog", description: "d", sourceOfStatus: "SUBSCRIPTION_STATUS", status: "SUBSCRIBED" })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.subscribe({
      emailAddress: "example@example.com",
      subscriptionId: "7148714",
      legalBasis: "CONSENT_WITH_NOTICE",
    });
    expect(result.status).toBe("SUBSCRIBED");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      emailAddress: "example@example.com",
      subscriptionId: "7148714",
      legalBasis: "CONSENT_WITH_NOTICE",
    });
  });

  test("unsubscribe sends the private app header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "7148714", name: "Blog", description: "d", sourceOfStatus: "SUBSCRIPTION_STATUS", status: "NOT_SUBSCRIBED" })
    );
    const client = new OrchidClient({ fetch, privateAppToken: "private-token" });
    const result = await client.unsubscribe({ emailAddress: "example@example.com", subscriptionId: "7148714" });
    expect(result.status).toBe("NOT_SUBSCRIBED");
    expect(calls[0]?.headers.get("private-app-legacy")).toBe("private-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/communication-preferences/v3/unsubscribe");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(statusPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getEmailStatus("example@example.com");
    expect(result.recipient).toBe("example@example.com");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDefinitions()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDefinitions()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/communication-preferences/v3/definitions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getDefinitions()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /communication-preferences/v3/definitions",
      "GET /communication-preferences/v3/status/email/{emailAddress}",
      "POST /communication-preferences/v3/subscribe",
      "POST /communication-preferences/v3/unsubscribe",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_subscription_definitions handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ subscriptionDefinitions: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_subscription_definitions");
    if (!tool) {
      throw new Error("get_subscription_definitions tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"subscriptionDefinitions\":[]}");
  });

  test("get_contact_subscription_statuses validates its input", async () => {
    const { fetch } = mockFetch(() => json(statusPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_contact_subscription_statuses", { emailAddress: "" });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("get_contact_subscription_statuses", { emailAddress: "example@example.com" });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toContain("example@example.com");
  });

  test("subscribe_contact reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ category: "VALIDATION_ERROR", correlationId: "c", message: "bad" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("subscribe_contact", {
      emailAddress: "example@example.com",
      subscriptionId: "7148714",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unsubscribe_contact forwards legal basis fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "7148714", name: "Blog", description: "d", sourceOfStatus: "SUBSCRIPTION_STATUS", status: "NOT_SUBSCRIBED" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("unsubscribe_contact", {
      emailAddress: "example@example.com",
      subscriptionId: "7148714",
      legalBasis: "NON_GDPR",
      legalBasisExplanation: "user asked",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      emailAddress: "example@example.com",
      subscriptionId: "7148714",
      legalBasis: "NON_GDPR",
      legalBasisExplanation: "user asked",
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
