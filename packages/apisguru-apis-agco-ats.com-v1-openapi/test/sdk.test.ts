import { describe, expect, it, mock } from "bun:test";
import { ApiError, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

const BASE_URL = "https://api.example.com";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

type Responder = (request: RecordedRequest, callIndex: number) => Response;

function makeFetch(responder: Responder): { fn: ReturnType<typeof mock>; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fn = mock(async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(request);
    return responder(request, calls.length - 1);
  });
  return { fn, calls };
}

describe("SDK endpoint manifest", () => {
  it("exposes unique operations with absolute paths and operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  it("builds same-origin URLs with encoded path segments and filtered query values", () => {
    const client = createClient({ baseUrl: BASE_URL });
    const url = client.buildUrl("/api/v2/AuthorizationCategories/a b", {
      limit: 10,
      flag: true,
      skipped: undefined,
      empty: "",
    });
    expect(url.toString()).toBe("https://api.example.com/api/v2/AuthorizationCategories/a%20b?limit=10&flag=true");
  });

  it("rejects base URLs with an unsupported protocol", () => {
    const client = createClient({ baseUrl: "ftp://api.example.com" });
    expect(() => client.buildUrl("/api/v2/Brands")).toThrow("Unsupported protocol: ftp:");
  });
});

describe("SDK transport", () => {
  it("dispatches GET requests with bearer auth and parses JSON responses", async () => {
    const { fn, calls } = makeFetch(() => Response.json({ brands: ["Fendt"] }));
    const client = createClient({ baseUrl: BASE_URL, token: "secret-token", fetch: fn });

    const result = await client.call<{ brands: string[] }>("Brands_Brands");

    expect(result).toEqual({ brands: ["Fendt"] });
    expect(calls.length).toBe(1);
    const sent = calls[0]!;
    expect(sent.method).toBe("GET");
    expect(sent.url).toBe("https://api.example.com/api/v2/Brands");
    expect(sent.headers.get("authorization")).toBe("Bearer secret-token");
    expect(sent.headers.get("accept")).toBe("application/json");
  });

  it("serialises JSON bodies for write operations", async () => {
    const { fn, calls } = makeFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: BASE_URL, fetch: fn });

    const result = await client.call("Files_PostFile", { body: { name: "manual.pdf", state: "Created" } });

    expect(result).toBeUndefined();
    const sent = calls[0]!;
    expect(sent.method).toBe("POST");
    expect(sent.body).toBe('{"name":"manual.pdf","state":"Created"}');
    expect(sent.headers.get("content-type")).toBe("application/json");
  });

  it("substitutes path parameters and rejects missing ones", async () => {
    const { fn, calls } = makeFetch(() => Response.json({ id: "B-1" }));
    const client = createClient({ baseUrl: BASE_URL, fetch: fn });

    await client.call("Bundles_GetBundle", { pathParams: { ID: "B-1" } });
    expect(calls[0]!.url).toBe("https://api.example.com/api/v2/Bundles/B-1");

    await expect(client.call("Bundles_GetBundle")).rejects.toThrow("Missing required path parameter: ID");
  });

  it("retries throttled responses and then succeeds", async () => {
    const { fn, calls } = makeFetch((_request, callIndex) =>
      callIndex === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : Response.json({ ok: true })
    );
    const client = createClient({ baseUrl: BASE_URL, fetch: fn, maxRetries: 2, baseDelayMs: 1 });

    const result = await client.call<{ ok: boolean }>("Brands_Brands");

    expect(result).toEqual({ ok: true });
    expect(calls.length).toBe(2);
  });

  it("raises ApiError with the status and parsed body for failed responses", async () => {
    const { fn } = makeFetch(() => Response.json({ message: "not found" }, { status: 404 }));
    const client = createClient({ baseUrl: BASE_URL, fetch: fn, maxRetries: 0 });

    const failure = client.call("Brands_Brands");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404, body: { message: "not found" } });
  });

  it("rejects malformed JSON payloads from successful responses", async () => {
    const { fn } = makeFetch(() => new Response("{oops", { status: 200 }));
    const client = createClient({ baseUrl: BASE_URL, fetch: fn, maxRetries: 0 });

    await expect(client.call("Brands_Brands")).rejects.toThrow("Malformed JSON response");
  });

  it("blocks CRLF header injection", async () => {
    const { fn, calls } = makeFetch(() => Response.json({ ok: true }));
    const client = createClient({
      baseUrl: BASE_URL,
      fetch: fn,
      maxRetries: 0,
      headers: { "X-Trace": "safe\r\nInjected: evil" },
    });

    await expect(client.call("Brands_Brands")).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls.length).toBe(0);
  });
});

describe("MCP server", () => {
  it("exposes one strict tool per SDK endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ pathParams: {}, injected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(MCP_SERVER.tools.length).toBe(MCP_TOOLS.length);
  });

  it("executes tool handlers through the SDK transport", async () => {
    const { fn } = makeFetch(() => Response.json({ brands: ["Fendt"] }));
    const server = createMcpServer(createClient({ baseUrl: BASE_URL, fetch: fn }));

    const result = await server.callTool("brands_brands", { pathParams: {} });

    expect(result.isError).toBeFalsy();
    expect(result.content[0]!.type).toBe("text");
    expect(result.content[0]!.text).toBe('{"brands":["Fendt"]}');
  });

  it("returns an error result for invalid input and unknown tools", async () => {
    const { fn } = makeFetch(() => Response.json({ ok: true }));
    const server = createMcpServer(createClient({ baseUrl: BASE_URL, fetch: fn }));

    const invalid = await server.callTool("bundles_get_bundle", { pathParams: {} });
    expect(invalid.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", { pathParams: {} });
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]!.text).toContain("Unknown tool");
  });
});
