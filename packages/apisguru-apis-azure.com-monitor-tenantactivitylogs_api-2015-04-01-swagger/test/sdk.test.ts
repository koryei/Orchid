import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TenantActivityLogsClient,
  createClient,
  type EventDataCollection,
  type FetchLike,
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

const FILTER =
  "eventTimestamp ge '2015-01-21T20:00:00Z' and eventTimestamp le '2015-01-23T20:00:00Z' and resourceGroupName eq 'MSSupportGroup'";
const SELECT = "eventName,id,resourceGroupName,status,eventTimestamp";

const PAGE: EventDataCollection = {
  nextLink: "https://management.azure.com/providers/microsoft.insights/eventtypes/management/values?$skiptoken=abc",
  value: [
    {
      eventName: { value: "EndRequest", localizedValue: "End request" },
      eventTimestamp: "2015-01-21T22:14:26.9792776Z",
      level: "Informational",
      resourceGroupName: "MSSupportGroup",
      status: { value: "Succeeded" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/microsoft.insights/eventtypes/management/values",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("TenantActivityLogs_List");
  });
});

describe("TenantActivityLogsClient", () => {
  test("listTenantActivityLogs targets the management host with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new TenantActivityLogsClient({ fetch, token: "secret-token" });
    const result = await client.listTenantActivityLogs();
    expect(result).toEqual(PAGE);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/microsoft.insights/eventtypes/management/values");
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("forwards $filter and $select query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listTenantActivityLogs({ filter: FILTER, select: SELECT });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe(FILTER);
    expect(url.searchParams.get("$select")).toBe(SELECT);
    expect(url.searchParams.get("api-version")).toBe("2015-04-01");
  });

  test("omits empty query values and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new TenantActivityLogsClient({ fetch, apiVersion: "2014-04-01" });
    await client.listTenantActivityLogs({ filter: "", select: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$select")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("follows nextLink pages on the same origin", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PAGE) : json({ value: [] })
    );
    const client = new TenantActivityLogsClient({ fetch });
    const first = await client.listTenantActivityLogs();
    expect(first.nextLink).toBeDefined();
    const second = await client.listTenantActivityLogsNextPage(first.nextLink ?? "");
    expect(second.value).toEqual([]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("abc");
  });

  test("rejects cross-origin nextLink targets (SSRF)", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new TenantActivityLogsClient({ fetch });
    await expect(
      client.listTenantActivityLogsNextPage("https://evil.test/providers/microsoft.insights")
    ).rejects.toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new TenantActivityLogsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTenantActivityLogs()).resolves.toEqual(PAGE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new TenantActivityLogsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listTenantActivityLogs().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF header injection and unsupported protocols", async () => {
    const malformed = new TenantActivityLogsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listTenantActivityLogs()).rejects.toThrow("Malformed JSON response");

    const injected = new TenantActivityLogsClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      token: "bad\r\nX-Injected: 1",
    });
    await expect(injected.listTenantActivityLogs()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new TenantActivityLogsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts in-flight requests when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new TenantActivityLogsClient({ fetch: hanging, maxRetries: 0, timeoutMs: 10_000 });
    const controller = new AbortController();
    const pending = client.listTenantActivityLogs({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ filter: 42 }).success).toBe(false);
    }
  });

  test("tenant_activity_logs_list handler executes the SDK call with filter and select", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new TenantActivityLogsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_activity_logs_list");
    if (!tool) {
      throw new Error("tenant_activity_logs_list tool missing");
    }
    const result = await tool.handler({ filter: FILTER, select: SELECT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe(FILTER);
    expect(url.searchParams.get("$select")).toBe(SELECT);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new TenantActivityLogsClient({ fetch }));
    const invalid = await server.callTool("tenant_activity_logs_list", { filter: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_activity_logs_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("accepts an empty argument object and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new TenantActivityLogsClient({ fetch }));
    const result = await server.callTool("tenant_activity_logs_list", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
