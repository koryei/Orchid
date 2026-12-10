import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicySnippetCollection,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policySnippets";

const SNIPPETS: PolicySnippetCollection = {
  value: [
    {
      content: '<authentication-basic username="username" password="password" />',
      name: "Authenticate with Basic",
      scope: 268435471,
      toolTip:
        "Authenticate with the backend service using Basic authentication. Use in the inbound section at API scope.",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PolicySnippet_ListByService");
  });
});

describe("OrchidClient", () => {
  test("listPolicySnippets hits the policySnippets collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SNIPPETS));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listPolicySnippets({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value?.[0]?.name).toBe("Authenticate with Basic");
    expect(result.value?.[0]?.scope).toBe(268435471);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/policySnippets`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards the scope query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listPolicySnippets({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      scope: "Api",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("Api");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listPolicySnippets(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      { apiVersion: "2019-12-01-preview" }
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(SNIPPETS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPolicySnippets({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result).toEqual(SNIPPETS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listPolicySnippets({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
      .catch((err: unknown) => err);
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
    await expect(
      client.listPolicySnippets({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listPolicySnippets({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listPolicySnippets({
        subscriptionId: SUB,
        resourceGroupName: "../other",
        serviceName: SERVICE,
      })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listPolicySnippets({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listPolicySnippets({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listPolicySnippets(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list-policy-snippets handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SNIPPETS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_list_policy_snippets");
    if (!tool) {
      throw new Error("list-policy-snippets tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      scope: "All",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("All");
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SNIPPETS)).fetch }));
    const invalid = await server.callTool("api_management_list_policy_snippets", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_list_policy_snippets", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
