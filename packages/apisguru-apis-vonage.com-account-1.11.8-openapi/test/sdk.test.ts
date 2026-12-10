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

const ACCOUNT_BODY = {
  _embedded: { data: { id: 571700, name: "Vonage", status: "ACTIVE" } },
  page: 1,
  page_size: 100,
  total_items: 1,
  total_pages: 1,
};

const LOCATIONS_BODY = {
  _embedded: { data: [{ id: 327910, name: "Headquarters" }] },
  page: 1,
  page_size: 100,
  total_items: 1,
  total_pages: 1,
};

const LOCATION_BODY = {
  _embedded: { data: { id: 327910, name: "Headquarters" } },
  page: 1,
  page_size: 100,
  total_items: 1,
  total_pages: 1,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/accounts/{account_id}",
      "GET /api/accounts/{account_id}/locations",
      "GET /api/accounts/{account_id}/locations/{location_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAccount hits the account path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_BODY));
    const client = new OrchidClient({ fetch, token: "oauth-token" });
    const account = await client.getAccount(571700);
    expect(account).toEqual(ACCOUNT_BODY);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api.vonage.com/t/vbc.prod/provisioning/api/accounts/571700"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLocations decodes the locations HAL envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATIONS_BODY));
    const client = createClient({ fetch });
    const locations = await client.getLocations(571700);
    expect(locations).toEqual(LOCATIONS_BODY);
    expect(calls[0]?.url).toBe(
      "https://api.vonage.com/t/vbc.prod/provisioning/api/accounts/571700/locations"
    );
  });

  test("getLocation composes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_BODY));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/provisioning/" });
    const location = await client.getLocation(571700, 327910);
    expect(location).toEqual(LOCATION_BODY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/provisioning/api/accounts/571700/locations/327910");
  });

  test("rejects unsafe path segments before any request", () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_BODY));
    const client = new OrchidClient({ fetch });
    expect(() => client.getAccount("../admin")).toThrow("Invalid account_id path segment");
    expect(() => client.getLocation(1, "..")).toThrow("Invalid location_id path segment");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccount(1)).resolves.toEqual(ACCOUNT_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLocations(571700).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLocation(1, 2)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAccount(1)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT_BODY));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getAccount(1)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccount(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/accounts/1")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/accounts/{account_id}",
      "GET /api/accounts/{account_id}/locations",
      "GET /api/accounts/{account_id}/locations/{location_id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT_BODY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account");
    if (!tool) {
      throw new Error("get_account tool missing");
    }
    const result = await tool.handler({ account_id: 571700 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT_BODY));
  });

  test("get_location handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_location", { account_id: 571700 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_location", { account_id: 571700, location_id: 327910 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
