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
      "GET /api/contracts/",
      "GET /api/metadata/",
      "GET /api/naics/",
      "GET /api/vendor/{duns}",
      "GET /api/vendors/",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMetadata hits /api/metadata/ with the api key and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ sam: "2020-01-01", fpds: "2020-01-02" }));
    const client = new OrchidClient({ fetch, apiKey: "demo-key" });
    const metadata = await client.getMetadata();
    expect(metadata).toEqual({ sam: "2020-01-01", fpds: "2020-01-02" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://discovery.gsa.gov");
    expect(url.pathname).toBe("/api/metadata/");
    expect(url.searchParams.get("api_key")).toBe("demo-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listContracts forwards duns, naics, sort, direction and page", async () => {
    const { fetch, calls } = mockFetch(() => json([{ contract: 1 }]));
    const client = createClient({ fetch });
    const result = await client.listContracts({
      duns: "123456789",
      naics: "541512",
      sort: "amount",
      direction: "desc",
      page: "2",
    });
    expect(result).toEqual([{ contract: 1 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/contracts/");
    expect(url.searchParams.get("duns")).toBe("123456789");
    expect(url.searchParams.get("naics")).toBe("541512");
    expect(url.searchParams.get("sort")).toBe("amount");
    expect(url.searchParams.get("direction")).toBe("desc");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("api_key")).toBe(false);
  });

  test("listContracts rejects a malformed DUNS number without issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listContracts({ duns: "12345" })).rejects.toThrow("9-digit DUNS");
    expect(calls).toHaveLength(0);
  });

  test("listNaics and getVendor build the expected paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/base/" });
    await client.listNaics();
    await client.getVendor("987654321");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/base/api/naics/");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/base/api/vendor/987654321");
  });

  test("listVendors joins setaside arrays and keeps a single vehicle value", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listVendors({ naics: "541512", setasides: ["A6", "A5"], vehicle: "oasissb" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/vendors/");
    expect(url.searchParams.get("naics")).toBe("541512");
    expect(url.searchParams.get("setasides")).toBe("A6,A5");
    expect(url.searchParams.get("vehicle")).toBe("oasissb");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMetadata()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNaics().catch((err: unknown) => err);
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
    await expect(client.listVendors({ naics: "541512" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMetadata({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/naics/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is issued", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getMetadata()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/contracts/",
      "GET /api/metadata/",
      "GET /api/naics/",
      "GET /api/vendor/{duns}",
      "GET /api/vendors/",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_metadata handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ loads: 2 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_metadata");
    if (!tool) {
      throw new Error("get_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"loads\":2}");
  });

  test("get_vendor validates the DUNS input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_vendor", { duns: "abc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_vendor", { duns: "123456789" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_contracts and list_vendors handlers forward their arguments", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const contracts = tools.find((entry) => entry.name === "list_contracts");
    const vendors = tools.find((entry) => entry.name === "list_vendors");
    if (!contracts || !vendors) {
      throw new Error("expected tools missing");
    }
    const contractsResult = await contracts.handler({ duns: "123456789", page: "3" });
    expect(contractsResult.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("3");
    const vendorsResult = await vendors.handler({ naics: "541512", setasides: ["A6"] });
    expect(vendorsResult.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").searchParams.get("setasides")).toBe("A6");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
