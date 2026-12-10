import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/v1/system/countries");
    expect(keys).toContain("POST /api/v1/company/deepsearch/isin");
    expect(keys).toContain("GET /api/v1/company/{id}/{dataset}");
    expect(keys).toContain("POST /api/v1/vat-verification/lookup/{country}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("systemCountries performs a GET against the default server", async () => {
    const payload = [{ country_code: "AT", country_name: "Austria" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret" });
    const result = await client.systemCountries();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.kompany.com/api/v1/system/countries");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("user_key")).toBe("secret");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.companySearchName("DE", "Muster Straße/AG", { limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/company/search/name/DE/Muster%20Stra%C3%9Fe%2FAG");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("encodes form bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ valid: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.ibanBasic({ ibanNumber: "AT483200000012345864" });
    expect(result).toEqual({ valid: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.kompany.com/api/v1/iban-verification/check-iban");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("ibanNumber=AT483200000012345864");
  });

  test("forwards per-call headers such as the accept header of PepRetrieve", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.pepRetrieve("abc123", { accept: "application/pdf" });
    expect(calls[0]?.headers.get("accept")).toBe("application/pdf");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/pepsanction/retrieve/abc123");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["mini"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.companyAnnouncement("deadbeef")).resolves.toEqual(["mini"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.healthCheck().catch((err: unknown) => err);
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
    await expect(client.systemPricelist()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.healthCheck()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.healthCheck({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/system/countries")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch }).companyAnnouncement("")).rejects.toThrow(
      "Missing path parameter: id"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameter schemas are required strings", () => {
    const schema = buildInputSchema("/api/v1/company/{id}/super/{country}");
    expect(schema.safeParse({ id: "abc", country: "AT" }).success).toBe(true);
    expect(schema.safeParse({ id: "abc" }).success).toBe(false);
  });

  test("system_countries handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ country_code: "AT", country_name: "Austria" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "system_countries");
    if (!tool) {
      throw new Error("system_countries tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"country_code":"AT","country_name":"Austria"}]');
  });

  test("handlers pass path, query and form values to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ validationStatus: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vat_basic", {
      country: "AT",
      form: { vatNumber: "ATU12345678", companyName: "Example" },
      query: { lang: "EN" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/vat-verification/basic-check/AT");
    expect(url.searchParams.get("lang")).toBe("EN");
    expect(calls[0]?.body).toBe("vatNumber=ATU12345678&companyName=Example");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iban_basic", { form: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iban_basic", { form: { ibanNumber: "AT48" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
