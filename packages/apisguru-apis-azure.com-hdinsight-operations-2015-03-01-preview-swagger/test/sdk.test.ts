import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HDInsightClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const OPERATIONS_PATH = "/providers/Microsoft.HDInsight/operations";
const NEXT_LINK = `https://management.azure.com${OPERATIONS_PATH}?api-version=2015-03-01-preview&$skiptoken=page2`;

const FIRST_PAGE: OperationListResult = {
  value: [
    {
      name: "Microsoft.HDInsight/clusters/read",
      display: { provider: "Microsoft.HDInsight", resource: "clusters", operation: "read" },
    },
  ],
  nextLink: NEXT_LINK,
};

const SECOND_PAGE: OperationListResult = {
  value: [{ name: "Microsoft.HDInsight/clusters/write" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the HDInsight operations document", () => {
    expect(SDK_ENDPOINTS).toEqual([
      { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HDInsightClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(FIRST_PAGE));
    const client = new HDInsightClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();

    expect(result).toEqual(FIRST_PAGE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listOperations honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listOperations({ apiVersion: "2016-06-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-06-01");
  });

  test("listAllOperations follows nextLink pagination and respects maxPages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "page2" ? json(SECOND_PAGE) : json(FIRST_PAGE)
    );
    const client = new HDInsightClient({ fetch });

    const all = await client.listAllOperations();
    expect(all.map((entry) => entry.name)).toEqual([
      "Microsoft.HDInsight/clusters/read",
      "Microsoft.HDInsight/clusters/write",
    ]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");

    const single = await client.listAllOperations({ maxPages: 1 });
    expect(single.map((entry) => entry.name)).toEqual(["Microsoft.HDInsight/clusters/read"]);
    expect(calls).toHaveLength(3);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FIRST_PAGE)
    );
    const client = new HDInsightClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(FIRST_PAGE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new HDInsightClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, malformed payloads and cross-origin nextLinks", async () => {
    const malformedJson = new HDInsightClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    const jsonError = await malformedJson.listOperations().catch((err: unknown) => err);
    expect(jsonError instanceof ApiError).toBe(true);

    const malformedPayload = new HDInsightClient({
      fetch: mockFetch(() => json([1, 2, 3])).fetch,
    });
    await expect(malformedPayload.listOperations()).rejects.toThrow("Malformed operation list payload");

    const malformedEntry = new HDInsightClient({
      fetch: mockFetch(() => json({ value: [42] })).fetch,
    });
    await expect(malformedEntry.listOperations()).rejects.toThrow("Malformed operation payload");

    const hostile = new HDInsightClient({
      fetch: mockFetch(() => json({ value: [], nextLink: "https://evil.example.com/steal" })).fetch,
    });
    await expect(hostile.listAllOperations()).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection and unsupported base URL protocols", async () => {
    const injected = new HDInsightClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new HDInsightClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes a strict Zod tool covering every OpenAPI operation", () => {
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const entry of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
    expect(mcpKeys.size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FIRST_PAGE));
    const tools = createMcpTools(new HDInsightClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(FIRST_PAGE);
  });

  test("operations_list_all handler follows pagination with maxPages", async () => {
    const { fetch } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "page2" ? json(SECOND_PAGE) : json(FIRST_PAGE)
    );
    const server = createMcpServer(new HDInsightClient({ fetch }));
    const result = await server.callTool("operations_list_all", { maxPages: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new HDInsightClient({ fetch }));

    const invalid = await server.callTool("operations_list", { unexpected: true });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists both tools", async () => {
    const server = createMcpServer(new HDInsightClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-azure.com-hdinsight-operations-2015-03-01-preview-swagger");
  });
});
