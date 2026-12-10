import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { API_VERSION, FINAL_PAGE, OPERATIONS, SECOND_PAGE } from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const OPERATIONS_PATH = "/providers/Microsoft.Network/operations";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
    });
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("listOperations follows nextLink pages when requested", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.searchParams.get("$skiptoken") === "page-three") {
        return json(FINAL_PAGE);
      }
      if (url.searchParams.has("$skiptoken")) {
        return json(SECOND_PAGE);
      }
      return json({ ...OPERATIONS, nextLink: "https://management.azure.com/providers/Microsoft.Network/operations?$skiptoken=page-two" });
    });
    const client = new OrchidClient({ fetch });
    const paged = await client.listOperations({ followNextLink: true });
    expect(calls).toHaveLength(3);
    expect(paged.value?.map((entry) => entry.name)).toEqual([
      ...(OPERATIONS.value ?? []).map((entry) => entry.name),
      "Microsoft.Network/virtualNetworks/read",
      "Microsoft.Network/publicIPAddresses/read",
    ]);
    expect(paged.nextLink).toBeUndefined();
  });

  test("listOperations returns the first page untouched without followNextLink", async () => {
    const nextLink = "https://management.azure.com/providers/Microsoft.Network/operations?$skiptoken=page-two";
    const { fetch, calls } = mockFetch(() => json({ ...OPERATIONS, nextLink }));
    const client = createClient({ fetch });
    const first = await client.listOperations();
    expect(first.nextLink).toBe(nextLink);
    expect(calls).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, non-http bases and cross-origin nextLink", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/x/{id}", { id: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{id}", { id: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/x/{id}", { id: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() =>
      json({ nextLink: "https://evil.test/providers/Microsoft.Network/operations", value: [] })
    );
    const evilClient = new OrchidClient({ fetch });
    await expect(evilClient.listOperations({ followNextLink: true })).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listOperations();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS[0]?.method).toBe("GET");
    expect(MCP_TOOLS[0]?.path).toBe(OPERATIONS_PATH);
  });

  test("network_operations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_operations_list");
    if (!tool) {
      throw new Error("network_operations_list tool missing");
    }
    const result = await tool.handler({ apiVersion: API_VERSION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("reports HTTP failures as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("network_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("rejects invalid input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_operations_list", { apiVersion: "not-a-version" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.name).toBe("apisguru-apis-azure.com-network-operation-2017-11-01-swagger");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("network_operations_list");
  });
});
