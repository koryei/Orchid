import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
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

const clusterTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

const basePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  clusterName: "cluster1",
};

const configPath = { ...basePath, configurationName: "core-site" };

const clusterUrl =
  "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.HDInsight/clusters/cluster1";

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain(`POST ${clusterTemplate}/configurations`);
    expect(pairs).toContain(`GET ${clusterTemplate}/configurations/{configurationName}`);
    expect(pairs).toContain(`POST ${clusterTemplate}/configurations/{configurationName}`);
  });

  it("lists all cluster configurations with encoded path params and api-version", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ configurations: { "core-site": { "fs.defaultFS": "wasb://test" } } })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Configurations_List({ path: basePath });
    expect(response.status).toBe(200);
    const data = response.data as { configurations: Record<string, Record<string, string>> };
    expect(data.configurations["core-site"]?.["fs.defaultFS"]).toBe("wasb://test");
    const request = requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${clusterUrl}/configurations`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("gets a single named configuration", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ "fs.defaultFS": "wasb://test.blob.core.windows.net" })
    );
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    const response = await client.Configurations_Get({ path: configPath });
    const data = response.data as Record<string, string>;
    expect(data["fs.defaultFS"]).toBe("wasb://test.blob.core.windows.net");
    const url = new URL(requests[0]?.url ?? "");
    expect(requests[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`${clusterUrl}/configurations/core-site`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("posts a configuration body and honors a custom api-version", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    const response = await client.Configurations_Update({
      path: configPath,
      query: { "api-version": "2018-06-01-preview" },
      body: { "restAuthCredential.isEnabled": "true" },
    });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ "restAuthCredential.isEnabled": "true" });
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("Configurations_Get", {
        path: { ...basePath, configurationName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "configurationName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ code: "TooManyRequests" }, 429, { "retry-after": "0" });
      return json({ configurations: {} });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Configurations_List({ path: basePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Configurations_Get({ path: configPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "NotFound", message: "missing" }, 404, { "retry-after": "7" })
    );
    const client = createClient({ fetch });
    const failure = client.Configurations_Get({ path: configPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: 7 });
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
    await expect(client.Configurations_List({ path: basePath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.Configurations_List({ path: basePath }),
      client.Configurations_Get({ path: configPath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toEqual([
      "hdinsight_configurations_list",
      "hdinsight_configurations_get",
      "hdinsight_configurations_update",
    ]);
  });

  it("covers every OpenAPI method/path pair", () => {
    const specPairs = new Set([
      `POST ${clusterTemplate}/configurations`,
      `GET ${clusterTemplate}/configurations/{configurationName}`,
      `POST ${clusterTemplate}/configurations/{configurationName}`,
    ]);
    const toolPairs = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const sdkPairs = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const pair of specPairs) {
      expect(toolPairs.has(pair)).toBe(true);
      expect(sdkPairs.has(pair)).toBe(true);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ configurations: { gateway: {} } }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("hdinsight_configurations_list", {
      path: basePath,
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(`${clusterUrl}/configurations`);
    expect(requests[0]?.method).toBe("POST");
  });

  it("forwards the update body and configuration name", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("hdinsight_configurations_update", {
      path: configPath,
      body: { "restAuthCredential.isEnabled": "true" },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(`${clusterUrl}/configurations/core-site`);
    expect(requests[0]?.method).toBe("POST");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({
      "restAuthCredential.isEnabled": "true",
    });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "Configurations_Get");
    expect(getTool).toBeDefined();
    await expect(getTool?.handler({ path: basePath })).rejects.toThrow();
    const updateTool = MCP_TOOLS.find((tool) => tool.operationId === "Configurations_Update");
    await expect(
      updateTool?.handler({ path: configPath, body: { nested: { not: "a string" } } })
    ).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "Configurations_List");
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("hdinsight_configurations_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
