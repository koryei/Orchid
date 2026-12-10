import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  fillPath,
} from "../src/index";

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | null | undefined;
}

function mockFetch(
  handler: (captured: Captured) => Response | Promise<Response>
): { fetch: typeof fetch; calls: Captured[] } {
  const calls: Captured[] = [];
  const impl = async (
    input: string | URL | Request,
    init?: RequestInit
  ): Promise<Response> => {
    const url = input instanceof URL ? input : new URL(String(input));
    const captured: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal,
    };
    calls.push(captured);
    return handler(captured);
  };
  return { fetch: impl as typeof fetch, calls };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://ethereum.apidapp.com/1";

describe("SDK_ENDPOINTS parity", () => {
  it("exposes 54 unique operations with no duplicate METHOD/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(54);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every SDK endpoint has a matching MCP tool", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    expect(mcpKeys.size).toBe(sdkKeys.size);
  });

  it("keeps every MCP tool name unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("OrchidClient", () => {
  it("performs GET /version against the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ version: "1.0.0" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getVersion();
    expect(result).toEqual({ version: "1.0.0" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.toString()).toBe(`${BASE}/version`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  it("encodes path parameters and sends the X-Api-Key header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ balance: "10" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await client.getBlockTransaction("12/../etc", "0");
    expect(calls[0]?.url.pathname).toBe("/1/block/12%2F..%2Fetc/transaction/0");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("secret-key");
  });

  it("serializes a JSON body for POST /transaction", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ hash: "0xabc" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createTransaction({
      body: { to: "0xdef", value: 1 },
    });
    expect(result).toEqual({ hash: "0xabc" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ to: "0xdef", value: 1 });
  });

  it("forwards the token query parameter on GET /key", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ keys: [] }));
    const client = new OrchidClient({ fetch });
    await client.getKey({ query: { token: "abc" } });
    expect(calls[0]?.url.searchParams.get("token")).toBe("abc");
  });

  it("retries 429 responses honoring Retry-After", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return jsonResponse({ ok: true });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.getWallet();
    expect(result).toEqual({ ok: true });
    expect(calls.length).toBe(2);
  });

  it("throws ApiError on non-retryable failures", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: "nope" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBlock("1")).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.com" });
    expect(() => client.buildUrl("/version")).toThrow("Unsupported protocol");
  });

  it("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getVersion()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  it("propagates caller aborts to the in-flight request", async () => {
    const fetchImpl = (
      _input: string | URL | Request,
      init?: RequestInit
    ): Promise<Response> =>
      new Promise((resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new Error("aborted"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        setTimeout(() => resolve(jsonResponse({ ok: true })), 100);
      });
    const client = new OrchidClient({ fetch: fetchImpl as typeof fetch, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.getVersion({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("fillPath", () => {
  it("percent-encodes path values and rejects missing parameters", () => {
    expect(fillPath("/key/{key}", { key: "a b/c" })).toBe("/key/a%20b%2Fc");
    expect(() => fillPath("/key/{key}", {})).toThrow("Missing path parameter: key");
  });
});

describe("MCP tools", () => {
  it("validates input with the strict Zod schema", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_account");
    expect(tool).toBeDefined();
    const bad = await tool?.handler({ id: "1", unexpected: true });
    expect(bad?.isError).toBe(true);
  });

  it("executes the handler wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ balance: "42" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_account", { id: "7" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"balance":"42"}');
    expect(calls[0]?.url.pathname).toBe("/1/account/7");
  });

  it("reports unknown tools as errors", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });

  it("lists every tool with a description and schema", () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = server.listTools();
    expect(listed.length).toBe(54);
    for (const entry of listed) {
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
