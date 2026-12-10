import { describe, expect, it } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, fillPath } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  respond: (recorded: Recorded) => Response
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(recorded);
    return respond(recorded);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const CATALOG = "projects/1234/locations/global/catalogs/default_catalog";

describe("SDK endpoints", () => {
  it("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(40);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(40);
    expect(keys.has("GET /v2/{catalog}:completeQuery")).toBe(true);
    expect(keys.has("POST /v2/{placement}:search")).toBe(true);
  });

  it("fills path placeholders and keeps slashes", () => {
    expect(fillPath("/v2/{catalog}:completeQuery", { catalog: CATALOG })).toBe(
      `/v2/${CATALOG}:completeQuery`
    );
    expect(() => fillPath("/v2/{name}", { name: "" })).toThrow();
  });
});

describe("client requests", () => {
  it("performs a GET with query parameters and bearer auth", async () => {
    const mock = mockFetch(() => json({ completionResults: [{ suggestion: "shoe" }] }));
    const client = new OrchidClient({ accessToken: "secret", fetch: mock.fetch });
    const result = await client.completeQuery(CATALOG, {
      query: { query: "sh", visitorId: "v1", maxSuggestions: 5, languageCodes: "en-US" },
    });
    expect(result).toEqual({ completionResults: [{ suggestion: "shoe" }] });
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(`/v2/${CATALOG}:completeQuery`);
    expect(call?.url.searchParams.get("query")).toBe("sh");
    expect(call?.url.searchParams.get("maxSuggestions")).toBe("5");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret");
  });

  it("sends a JSON body on POST and uses the api key", async () => {
    const mock = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ apiKey: "k-123", fetch: mock.fetch });
    await client.search("projects/p/locations/global/catalogs/c/servingConfigs/s", {
      body: { query: "shoes" },
    });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url.searchParams.get("key")).toBe("k-123");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ query: "shoes" }));
  });

  it("retries a 429 response honoring Retry-After", async () => {
    let attempt = 0;
    const mock = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ error: "rate" }, 429, { "Retry-After": "0" });
      }
      return json({ catalogs: [] });
    });
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listCatalogs("projects/p/locations/global");
    expect(result).toEqual({ catalogs: [] });
    expect(mock.calls.length).toBe(2);
  });

  it("throws ApiError for a non-retryable failure", async () => {
    const mock = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    expect(client.listProducts("projects/p/locations/global/catalogs/c/branches/0")).rejects.toBeInstanceOf(
      ApiError
    );
  });

  it("blocks cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "https://retail.googleapis.com" });
    expect(() => client.buildUrl("/v2/x")).not.toThrow();
    expect(() => client.buildUrl("//evil.example.com/v2/x")).toThrow();
  });
});

describe("MCP tools", () => {
  it("exposes one strict-schema tool per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(40);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("routes a tool call to the SDK client", async () => {
    const mock = mockFetch(() => json({ id: "op-1", done: true }));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("get_operation", { name: "projects/p/operations/op-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("op-1");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  it("reports validation and transport errors as tool errors", async () => {
    const mock = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 0 }));
    const invalid = await server.callTool("predict", {});
    expect(invalid.isError).toBe(true);
    const failed = await server.callTool("predict", { placement: "projects/p/locations/global/catalogs/c/servingConfigs/s" });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("500");
  });
});
