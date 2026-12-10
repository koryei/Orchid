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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{country}",
      "GET /{country}/{region}",
      "GET /{country}/{region}/{district}",
      "GET /{country}/{region}/{district}/{ward}",
      "GET /{country}/{region}/{district}/{ward}/{street}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("regions requests /{country} and decodes the payload", async () => {
    const payload = [{ region: "Mbeya" }, { region: "Dar es Salaam" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const regions = await client.regions({ country: "Tanzania" });
    expect(regions).toEqual(payload as unknown as typeof regions);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://mtaa-api.herokuapp.com/api/tanzania");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("districts lowercases and encodes both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json([{ district: "Rungwe", postcode: 53501 }]));
    const client = createClient({ fetch });
    await client.districts({ country: "Tanzania", region: "Mbeya" });
    expect(calls[0]?.url).toBe("https://mtaa-api.herokuapp.com/api/tanzania/mbeya");
  });

  test("wards, streets and neighborhoods nest path segments in order", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.wards({ country: "tanzania", region: "mbeya", district: "rungwe" });
    await client.streets({ country: "tanzania", region: "mbeya", district: "rungwe", ward: "kiwira" });
    await client.neighborhoods({
      country: "tanzania",
      region: "mbeya",
      district: "rungwe",
      ward: "kiwira",
      street: "ilundo",
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/tanzania/mbeya/rungwe",
      "/api/tanzania/mbeya/rungwe/kiwira",
      "/api/tanzania/mbeya/rungwe/kiwira/ilundo",
    ]);
  });

  test("honours a custom baseUrl with a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.regions({ country: "tanzania" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/tanzania");
  });

  test("rejects empty, traversal and separator path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.regions({ country: "  " })).rejects.toThrow("Missing required path parameter");
    await expect(client.districts({ country: "tanzania", region: "../etc" })).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(client.wards({ country: "tanzania", region: "mbeya", district: "a/b" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ region: "Mbeya" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.regions({ country: "tanzania" })).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.regions({ country: "tanzania" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Resource not Found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.districts({ country: "tanzania", region: "nowhere" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.regions({ country: "tanzania" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.regions({ country: "tanzania" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tanzania")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.regions({ country: "tanzania" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{country}",
      "GET /{country}/{region}",
      "GET /{country}/{region}/{district}",
      "GET /{country}/{region}/{district}/{ward}",
      "GET /{country}/{region}/{district}/{ward}/{street}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_regions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ region: "Mbeya" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_regions");
    if (!tool) {
      throw new Error("list_regions tool missing");
    }
    const result = await tool.handler({ country: "tanzania" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"region\":\"Mbeya\"}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/tanzania");
  });

  test("list_streets handler validates input and forwards path params", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_streets", { country: "tanzania", ward: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_streets", {
      country: "tanzania",
      region: "mbeya",
      district: "rungwe",
      ward: "kiwira",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/tanzania/mbeya/rungwe/kiwira");
  });

  test("list_neighborhoods handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Resource not Found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_neighborhoods", {
      country: "tanzania",
      region: "mbeya",
      district: "rungwe",
      ward: "kiwira",
      street: "ilundo",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
