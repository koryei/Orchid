import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Customer,
  type FetchLike,
  type JwtResponse,
  type ResponseStatus,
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

const customer: Customer = {
  companyName: "Acme",
  faceRecognitionType: "AWS",
  password: "s3cret",
  username: "user@example.test",
};

const registered: ResponseStatus = { code: "success", message: "registered" };

const jwt: JwtResponse = { token: "abc.def.ghi", type: "Bearer", userId: 7, role: "ADMIN" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /authentication/customer/registration",
      "POST /authentication/customer/token",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("register posts the customer payload as JSON and decodes ResponseStatus", async () => {
    const { fetch, calls } = mockFetch(() => json(registered));
    const client = new OrchidClient({ fetch });
    const result = await client.register(customer);
    expect(result).toEqual(registered);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://faceidentity-beta.azurewebsites.net/api/v1.0.0/authentication/customer/registration"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(customer);
  });

  test("authenticateUser returns the JWT envelope and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(jwt));
    const client = createClient({ fetch, accessToken: "session-token" });
    const result = await client.authenticateUser({ username: "user@example.test", password: "s3cret" });
    expect(result).toEqual(jwt);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1.0.0/authentication/customer/token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer session-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      username: "user@example.test",
      password: "s3cret",
    });
  });

  test("honours a custom base URL while keeping the request same-origin", async () => {
    const { fetch, calls } = mockFetch(() => json(registered));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.register(customer);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/authentication/customer/registration");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(jwt)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authenticateUser({ username: "u", password: "p" })).resolves.toEqual(jwt);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ERR", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.register(customer).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ERR", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "AUTH", message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authenticateUser({ username: "u", password: "p" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.register(customer)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.register(customer, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/authentication/customer/token")).toThrow("Unsupported protocol");
  });

  test("rejects header injection via CRLF in configured headers", async () => {
    const { fetch } = mockFetch(() => json(registered));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.register(customer)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /authentication/customer/registration",
      "POST /authentication/customer/token",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authenticate_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ token: "t", type: "Bearer" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authenticate_user");
    if (!tool) {
      throw new Error("authenticate_user tool missing");
    }
    const result = await tool.handler({ username: "u", password: "p" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"token\":\"t\",\"type\":\"Bearer\"}");
  });

  test("register_customer validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "BAD", message: "invalid" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("register_customer", { companyName: "Acme" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("register_customer", customer);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(registered)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
