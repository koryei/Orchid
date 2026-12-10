import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOL_NAMES,
  MCP_TOOL_SUMMARIES,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const operationsPayload = {
  value: [
    {
      name: "Microsoft.HDInsight/clusters/read",
      display: { provider: "Microsoft.HDInsight", resource: "Clusters", operation: "read" },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.HDInsight/operations?page=2",
};

describe("SDK client", () => {
  it("exposes an endpoint manifest covering the HDInsight operations surface", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/providers/Microsoft.HDInsight/operations");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });

  it("lists operations with the api-version query and bearer token", async () => {
    const { fetch, requests } = mockFetch(() => json(operationsPayload));
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Operations_List({});
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const data = response.data as typeof operationsPayload;
    expect(data.value[0]?.name).toBe("Microsoft.HDInsight/clusters/read");
    expect(data.nextLink).toContain("page=2");
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/providers/Microsoft.HDInsight/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("forwards caller-supplied query params and honours a custom api version", async () => {
    const { fetch, requests } = mockFetch(() => json(operationsPayload));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test",
      apiVersion: "2021-01-01",
      headers: { "x-ms-client-request-id": "req-1" },
    });
    await client.call("Operations_List", { query: { "$top": 5, apiVersionOverride: undefined } });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2021-01-01");
    expect(requests[0]?.headers.get("x-ms-client-request-id")).toBe("req-1");
  });

  it("rejects unknown operation ids before touching the network", async () => {
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    expect(() => client.endpoint("Operations_List")).not.toThrow();
    const bogus = "Operations_Missing" as unknown as Parameters<typeof client.dispatch>[0];
    await expect(client.dispatch(bogus, {})).rejects.toThrow(/Unknown operation/);
    expect(requests).toHaveLength(0);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json(operationsPayload);
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Operations_List({});
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Operations_List({})).rejects.toMatchObject({ status: 503 });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "InvalidApiVersion" } }, 400, { "retry-after": "7" })
    );
    const client = createClient({ fetch });
    const failure = client.Operations_List({});
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 400, retryAfter: 7 });
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.Operations_List({})).rejects.toThrow(/timed out after 5ms/);
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json(operationsPayload));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([client.Operations_List({}), client.Operations_List({})]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });

  it("returns raw text for non-JSON responses", async () => {
    const { fetch } = mockFetch(() => new Response("plain-body", { status: 200 }));
    const client = createClient({ fetch });
    const response = await client.Operations_List({});
    expect(response.text).toBe("plain-body");
    expect(response.data).toBe("plain-body");
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe("/providers/Microsoft.HDInsight/operations");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ query: { apiVersion: "2018-06-01-preview" } }).success).toBe(
        true
      );
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json(operationsPayload));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("hdinsight_operations_list", {
      query: { apiVersion: "2018-06-01-preview" },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.HDInsight/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const listTool = MCP_TOOLS[0];
    expect(listTool).toBeDefined();
    await expect(listTool?.handler({ query: { apiVersion: "" } })).rejects.toThrow();
    await expect(listTool?.handler({ path: { subscriptionId: "s" } })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("hdinsight_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
    expect(MCP_TOOL_NAMES).toEqual(["hdinsight_operations_list"]);
    expect(MCP_TOOL_SUMMARIES["hdinsight_operations_list"]).toContain("operations");
  });
});
