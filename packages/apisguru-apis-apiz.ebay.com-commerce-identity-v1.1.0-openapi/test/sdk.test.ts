import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const userProfile = {
  userId: "user-123",
  username: "orchid-buyer",
  accountType: "BUSINESS",
  status: "CONFIRMED",
  registrationMarketplaceId: "EBAY_US",
  businessAccount: {
    name: "Orchid LLC",
    email: "billing@orchid.test",
    website: "https://orchid.test",
    address: { city: "San Jose", country: "US", postalCode: "95125" },
    primaryContact: { firstName: "Ada", lastName: "Lovelace" },
    primaryPhone: { countryCode: "US", number: "4085550100", phoneType: "MOBILE" },
  },
  individualAccount: {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@orchid.test",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /user/"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUser decodes the profile and hits /commerce/identity/v1/user/", async () => {
    const { fetch, calls } = mockFetch(() => json(userProfile));
    const client = new OrchidClient({ fetch });
    const profile = await client.getUser();
    expect(profile.userId).toBe("user-123");
    expect(profile.businessAccount?.address?.city).toBe("San Jose");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apiz.ebay.com/commerce/identity/v1/user/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the OAuth bearer token and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(userProfile));
    const client = createClient({ fetch, accessToken: "user-token", headers: { "X-Trace-Id": "abc" } });
    await client.getUser();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer user-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(userProfile));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/identity/", timeoutMs: 1_000 });
    await client.getUser({ timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/identity/user/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(userProfile)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const profile = await client.getUser();
    expect(profile.username).toBe("orchid-buyer");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser().catch((err: unknown) => err);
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
    await expect(client.getUser()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/user/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(userProfile));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getUser()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /user/"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_user handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(userProfile));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user");
    if (!tool) {
      throw new Error("get_user tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.userId).toBe("user-123");
    expect(decoded.businessAccount.primaryContact.lastName).toBe("Lovelace");
    expect(calls).toHaveLength(1);
  });

  test("get_user handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_user", { timeoutMs: -5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(userProfile)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
