import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ComplianceResult,
  type ComplianceResultList,
  type FetchLike,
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

const RESULT: ComplianceResult = {
  id: "/subscriptions/sub/providers/Microsoft.Security/complianceResults/DesignateMoreThanOneOwner",
  name: "DesignateMoreThanOneOwner",
  properties: { resourceStatus: "Healthy" },
  type: "Microsoft.Security/complianceResults",
};

const RESULT_LIST: ComplianceResultList = {
  value: [RESULT],
  nextLink: "https://management.azure.com/next-page",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /{resourceId}/providers/Microsoft.Security/complianceResults/{complianceResultName}",
      "GET /{scope}/providers/Microsoft.Security/complianceResults",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("complianceResultsGet interpolates the resource id and result name", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.complianceResultsGet({
      resourceId: "/subscriptions/sub id",
      complianceResultName: "DesignateMoreThanOneOwner",
    });
    expect(result).toEqual(RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Security/complianceResults/DesignateMoreThanOneOwner"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("complianceResultsList hits the scope path with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT_LIST));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.complianceResultsList({ scope: "/subscriptions/20ff7fc3" });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("https://management.azure.com/next-page");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/20ff7fc3/providers/Microsoft.Security/complianceResults");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT_LIST));
    const client = new OrchidClient({ fetch });
    await client.complianceResultsList({
      scope: "providers/Microsoft.Management/managementGroups/mg",
      apiVersion: "2019-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Security/complianceResults"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" }) : json(RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.complianceResultsGet({ resourceId: "subscriptions/s", complianceResultName: "r" })
    ).resolves.toEqual(RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.complianceResultsList({ scope: "subscriptions/s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.complianceResultsList({ scope: "subscriptions/s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.complianceResultsList({ scope: "subscriptions/s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Security/complianceResults")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.complianceResultsGet({ resourceId: "", complianceResultName: "r" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.complianceResultsGet({ resourceId: "subscriptions/s", complianceResultName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.complianceResultsList({ scope: "subscriptions/s" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.complianceResultsList({ scope: "s" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{resourceId}/providers/Microsoft.Security/complianceResults/{complianceResultName}",
      "GET /{scope}/providers/Microsoft.Security/complianceResults",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("compliance_results_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "compliance_results_get");
    if (!tool) {
      throw new Error("compliance_results_get tool missing");
    }
    const result = await tool.handler({ resourceId: "subscriptions/s", complianceResultName: "r" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RESULT));
  });

  test("compliance_results_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("compliance_results_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("compliance_results_list", { scope: "subscriptions/s" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("serializes list data and reports unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RESULT_LIST)).fetch }));
    const ok = await server.callTool("compliance_results_list", { scope: "subscriptions/s" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RESULT_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
