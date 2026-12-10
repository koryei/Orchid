import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlOperationsClient,
  createClient,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const OPERATIONS_PAYLOAD: OperationListResult = {
  value: [
    {
      name: "Microsoft.Sql/operations/read",
      display: {
        provider: "Microsoft SQL Server",
        resource: "Operations",
        operation: "List Operations",
        description: "Lists the available SQL operations.",
      },
      origin: "user",
      properties: { service: "sql" },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Sql/operations?api-version=2015-05-01-preview&$skipToken=page2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Sql/operations",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("SqlOperationsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new SqlOperationsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS_PAYLOAD);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Sql/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listOperations forwards api-version override and $skipToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listOperations({ apiVersion: "2015-05-01-preview", skipToken: "page2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(url.searchParams.get("$skipToken")).toBe("page2");
  });

  test("listAllOperations follows nextLink across pages and blocks cross-origin links", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(OPERATIONS_PAYLOAD)
        : json({ value: [{ name: "Microsoft.Sql/servers/read" }] })
    );
    const client = new SqlOperationsClient({ fetch });
    const all = await client.listAllOperations();
    expect(all.map((entry) => entry.name)).toEqual([
      "Microsoft.Sql/operations/read",
      "Microsoft.Sql/servers/read",
    ]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skipToken")).toBe("page2");

    const hostile = new SqlOperationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      hostile.fetchOperationsPage("https://evil.example/providers/Microsoft.Sql/operations")
    ).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS_PAYLOAD)
    );
    const client = new SqlOperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlOperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF header injection and unsupported base URLs", async () => {
    const malformed = new SqlOperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const injected = new SqlOperationsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Tenant": "ok\r\nX-Evil: 1" },
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new SqlOperationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes strict Zod tools covering the Operations_List operation", () => {
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...covered]).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new SqlOperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ skipToken: "page2" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skipToken")).toBe("page2");
  });

  test("operations_fetch_page and operations_list_all handlers run real requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? json(OPERATIONS_PAYLOAD) : json({ value: [{ name: "second-page-op" }] })
    );
    const server = createMcpServer(new SqlOperationsClient({ fetch }));

    const page = await server.callTool("operations_fetch_page", { nextLink: OPERATIONS_PAYLOAD.nextLink });
    expect(page.isError).toBeUndefined();
    expect(page.content[0]?.text.includes("second-page-op")).toBe(true);
    expect(calls).toHaveLength(1);

    const all = await server.callTool("operations_list_all", {});
    expect(all.isError).toBeUndefined();
    expect(all.content[0]?.text).toBe(
      "[{\"name\":\"Microsoft.Sql/operations/read\",\"display\":{\"provider\":\"Microsoft SQL Server\",\"resource\":\"Operations\",\"operation\":\"List Operations\",\"description\":\"Lists the available SQL operations.\"},\"origin\":\"user\",\"properties\":{\"service\":\"sql\"}},{\"name\":\"second-page-op\"}]"
    );
    expect(calls).toHaveLength(3);
  });

  test("validates input, reports HTTP failures and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlOperationsClient({ fetch }));

    const invalid = await server.callTool("operations_fetch_page", { nextLink: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
