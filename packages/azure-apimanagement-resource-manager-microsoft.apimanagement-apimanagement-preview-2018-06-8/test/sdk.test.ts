import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  POLICY_SNIPPETS_PATH,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

const pathParams = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
};

const basePath = `/subscriptions/${pathParams.subscriptionId}/resourceGroups/${pathParams.resourceGroupName}/providers/Microsoft.ApiManagement/service/${pathParams.serviceName}/policySnippets`;

const snippets = {
  count: 2,
  value: [
    {
      name: "rate-limit",
      properties: {
        title: "Rate limit",
        description: "Limits calls per subscription key",
        snippet: "<rate-limit calls=\"5\" renewal-period=\"60\" />",
      },
    },
    {
      name: "validate-jwt",
      properties: {
        title: "Validate JWT",
        description: "Validates an OAuth token",
        snippet: "<validate-jwt header-name=\"Authorization\" />",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${POLICY_SNIPPETS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and percent-encodes path parameters", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "one two", y: "z" })).toBe("/a/one%20two/b/z");
    expect(() => fillPath("/a/{x}", {})).toThrow("Missing path parameter: x");
  });
});

describe("OrchidClient", () => {
  test("listPolicySnippets hits the ARM path with api-version and decodes snippets", async () => {
    const { fetch, calls } = mockFetch(() => json(snippets));
    const client = new OrchidClient({ fetch });
    const result = await client.listPolicySnippets(pathParams);
    expect(result.count).toBe(2);
    expect(result.value?.[0]?.properties?.title).toBe("Rate limit");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(basePath);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("scope")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("passes the scope filter and a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json(snippets));
    const client = createClient({ fetch });
    await client.listPolicySnippets(pathParams, { scope: "Api", apiVersion: "2018-06-01-preview" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("scope")).toBe("Api");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("sends the Azure AD bearer token and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(snippets));
    const client = new OrchidClient({ fetch, accessToken: "azure-token", headers: { "X-Trace-Id": "abc" } });
    await client.listPolicySnippets(pathParams, {}, { timeoutMs: 5_000 });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer azure-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(snippets));
    const client = new OrchidClient({ fetch, baseUrl: "https://localhost.test/arm/" });
    await client.listPolicySnippets(pathParams);
    expect(calls[0]?.url.startsWith("https://localhost.test/arm/subscriptions/")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(snippets)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPolicySnippets(pathParams);
    expect(result.count).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicySnippets(pathParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicySnippets(pathParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicySnippets(pathParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPolicySnippets(pathParams, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/policySnippets")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(snippets));
    const injected = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(injected.listPolicySnippets(pathParams)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects path traversal values by encoding them", async () => {
    const { fetch, calls } = mockFetch(() => json(snippets));
    const client = new OrchidClient({ fetch });
    await client.listPolicySnippets({ ...pathParams, serviceName: "../escape" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("..%2Fescape");
    expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${POLICY_SNIPPETS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...pathParams, bogus: 1 }).success).toBe(false);
    }
  });

  test("list_policy_snippets handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(snippets));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_policy_snippets");
    if (!tool) {
      throw new Error("list_policy_snippets tool missing");
    }
    const result = await tool.handler({ ...pathParams, scope: "All" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.value[1].properties.title).toBe("Validate JWT");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("All");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_policy_snippets", { ...pathParams, timeoutMs: -5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_policy_snippets", pathParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(snippets)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
