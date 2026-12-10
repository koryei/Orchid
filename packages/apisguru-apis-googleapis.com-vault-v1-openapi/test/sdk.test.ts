import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
    expect(SDK_ENDPOINTS).toHaveLength(32);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v1/matters");
    expect(keys).toContain("POST /v1/matters");
    expect(keys).toContain("DELETE /v1/matters/{matterId}");
    expect(keys).toContain("PUT /v1/matters/{matterId}");
    expect(keys).toContain("POST /v1/matters/{matterId}:count");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(new Set(keys).size).toBe(32);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listMatters sends query parameters and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ matters: [{ matterId: "m1", name: "Case" }], nextPageToken: "n1" })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listMatters({ pageSize: 5, state: "OPEN", view: "BASIC" });
    expect(page.nextPageToken).toBe("n1");
    expect(page.matters?.[0]?.matterId).toBe("m1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vault.googleapis.com");
    expect(url.pathname).toBe("/v1/matters");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("state")).toBe("OPEN");
    expect(url.searchParams.get("view")).toBe("BASIC");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createMatter sends a JSON body and a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ matterId: "m2", name: "New" }));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "key-abc" });
    const matter = await client.createMatter({ name: "New", description: "desc" });
    expect(matter.matterId).toBe("m2");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "New", description: "desc" });
    expect(new URL(call?.url ?? "").searchParams.get("key")).toBe("key-abc");
  });

  test("path parameters are encoded on getHold", async () => {
    const { fetch, calls } = mockFetch(() => json({ holdId: "h1" }));
    const client = new OrchidClient({ fetch });
    const hold = await client.getHold("matter one", "hold two");
    expect(hold.holdId).toBe("h1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/matters/matter%20one/holds/hold%20two");
  });

  test("deleteExport uses DELETE and parses an empty object", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteExport("m1", "e1");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/matters/m1/exports/e1");
  });

  test("cancelOperation posts to the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("operations/abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/operations/abc:cancel");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ matters: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMatters()).resolves.toEqual({ matters: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMatter("m1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listMatters()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listHolds("m1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listMatters({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/matters")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch }).getMatter("")).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listMatters()).rejects.toThrow("Invalid CRLF");
  });

  test("rejects path traversal segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteOperation("..")).rejects.toThrow("Unsafe path segment");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(32);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(32);
    expect(keys).toContain("GET /v1/matters");
    expect(keys).toContain("POST /v1/{name}:cancel");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("matters_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ matters: [{ matterId: "m1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "matters_list");
    if (!tool) {
      throw new Error("matters_list tool missing");
    }
    const result = await tool.handler({ pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"matters":[{"matterId":"m1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
  });

  test("matters_create validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ matterId: "m9", name: "X" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "matters_create");
    if (!tool) {
      throw new Error("matters_create tool missing");
    }
    const invalid = await tool.handler({ name: 42 });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ name: "X", description: "d" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "X", description: "d" });
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("matters_get", { matterId: "m1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and 32 tools are listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(32);
    expect(server.name).toBe("apisguru-apis-googleapis.com-vault-v1-openapi");
  });
});
