import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  NetLicensingClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: readonly MockResponse[]): { fetch: FetchLike; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    const response = responses[Math.min(index, responses.length - 1)] ?? { status: 200, body: "{}" };
    index += 1;
    return new Response(response.body ?? "", {
      status: response.status ?? 200,
      headers: { "Content-Type": "application/json", ...(response.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const ENVELOPE = JSON.stringify({ items: { item: [{ type: "Product", number: "P1" }] } });

describe("SDK_ENDPOINTS", () => {
  it("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(40);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(40);
    expect(keys.has("GET /license")).toBe(true);
    expect(keys.has("POST /licensee/{licenseeNumber}/validate")).toBe(true);
    expect(keys.has("GET /utility/licensingModels")).toBe(true);
  });
});

describe("NetLicensingClient", () => {
  it("sends Basic auth and lists products", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const client = new NetLicensingClient({ username: "demo", password: "demo", fetch });
    const result = await client.listProducts();
    expect(JSON.stringify(result)).toBe(ENVELOPE);
    expect(calls[0]?.url).toBe("https://go.netlicensing.io/core/v2/rest/product");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("demo:demo")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  it("uses an API key as the Basic auth password", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const client = new NetLicensingClient({ apiKey: "secret-token", fetch });
    await client.listLicensees();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("apiKey:secret-token")}`);
  });

  it("encodes form bodies as application/x-www-form-urlencoded", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const client = new NetLicensingClient({ fetch });
    await client.createProduct({ active: true, name: "Demo product", version: "1.0", vatMode: "NET" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const params = new URLSearchParams(calls[0]?.body ?? "");
    expect(params.get("name")).toBe("Demo product");
    expect(params.get("version")).toBe("1.0");
    expect(params.get("active")).toBe("true");
    expect(params.get("vatMode")).toBe("NET");
  });

  it("expands path parameters and forwards query flags on delete", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const client = new NetLicensingClient({ fetch });
    await client.deleteLicensee("L-1/2", true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/core/v2/rest/licensee/L-1%2F2");
    expect(url.searchParams.get("forceCascade")).toBe("true");
  });

  it("retries 503 responses before succeeding", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "{}", headers: { "Retry-After": "0" } },
      { status: 200, body: ENVELOPE },
    ]);
    const client = new NetLicensingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getToken("T-1");
    expect(JSON.stringify(result)).toBe(ENVELOPE);
    expect(calls.length).toBe(2);
  });

  it("throws ApiError for non-retryable status codes", async () => {
    const { fetch } = mockFetch([{ status: 403, body: JSON.stringify({ infos: {} }) }]);
    const client = new NetLicensingClient({ fetch, maxRetries: 0 });
    const error = await client.getProduct("P-404").catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(403);
  });
});

describe("MCP server", () => {
  it("exposes a tool per endpoint with executable handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  it("runs a tool handler against the SDK and returns text content", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const server = createMcpServer(new NetLicensingClient({ fetch }));
    const result = await server.callTool("list_products", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(ENVELOPE);
    expect(calls[0]?.url).toBe("https://go.netlicensing.io/core/v2/rest/product");
  });

  it("rejects invalid tool input through the strict Zod schema", async () => {
    const { fetch } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const server = createMcpServer(new NetLicensingClient({ fetch }));
    const result = await server.callTool("get_product", { productNumber: "" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("productNumber");
  });

  it("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch([{ status: 500, body: "{}" }]);
    const server = createMcpServer(new NetLicensingClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("list_tokens", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  it("returns an error for unknown tools", async () => {
    const { fetch } = mockFetch([{ status: 200, body: ENVELOPE }]);
    const server = createMcpServer(new NetLicensingClient({ fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
  });
});
