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

const poolPath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  instancePoolName: "testIP",
};

const samplePool = {
  id: "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.Sql/instancePools/testIP",
  name: "testIP",
  type: "Microsoft.Sql/instancePools",
  location: "onebox",
  tags: { a: "b" },
  sku: { name: "GP_Gen5", tier: "GeneralPurpose", family: "Gen5" },
  properties: {
    licenseType: "LicenseIncluded",
    subnetId:
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworks/vnet/subnets/subnet1",
    vCores: 8,
  },
};

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}"
    );
  });

  it("lists instance pools in a subscription with the api-version query", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [samplePool], nextLink: null }));
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.InstancePools_List({ path: { subscriptionId: "sub-id" } });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/subscriptions/sub-id/providers/Microsoft.Sql/instancePools");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("lists instance pools by resource group and encodes path parameters", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.InstancePools_ListByResourceGroup({
      path: { subscriptionId: "sub id", resourceGroupName: "rg/one" },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Sql/instancePools"
    );
  });

  it("gets a single instance pool", async () => {
    const { fetch, requests } = mockFetch(() => json(samplePool));
    const client = createClient({ fetch });
    const response = await client.InstancePools_Get({ path: poolPath });
    expect((response.data as { name: string }).name).toBe("testIP");
    expect(requests[0]?.method).toBe("GET");
    expect(new URL(requests[0]?.url ?? "").pathname.endsWith("/instancePools/testIP")).toBe(true);
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("InstancePools_Get", { path: { ...poolPath, instancePoolName: "" } })
    ).rejects.toThrow(/Missing path parameter "instancePoolName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json(samplePool);
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.InstancePools_Get({ path: poolPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.InstancePools_Get({ path: poolPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.InstancePools_Delete({ path: poolPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies for create and update", async () => {
    const { fetch, requests } = mockFetch(() => json(samplePool));
    const client = createClient({ fetch });
    await client.InstancePools_CreateOrUpdate({ path: poolPath, body: samplePool });
    await client.InstancePools_Update({ path: poolPath, body: { tags: { x: "y" } } });
    expect(requests[0]?.method).toBe("PUT");
    expect(requests[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toMatchObject({ location: "onebox" });
    expect(requests[1]?.method).toBe("PATCH");
    expect(JSON.parse(requests[1]?.body ?? "{}")).toEqual({ tags: { x: "y" } });
  });

  it("handles 202 accepted long-running responses without a body", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "azure-asyncoperation": "https://example.test/op/1" },
        })
    );
    const client = createClient({ fetch });
    const response = await client.InstancePools_Delete({ path: poolPath });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    expect(response.headers.get("azure-asyncoperation")).toBe("https://example.test/op/1");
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
    await expect(client.InstancePools_Get({ path: poolPath })).rejects.toThrow(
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
      client.InstancePools_Get({ path: poolPath }),
      client.InstancePools_Get({ path: poolPath }),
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
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool(
      "sql_instance_pools_list_by_resource_group",
      { path: { subscriptionId: "sub-id", resourceGroupName: "rg-1" } }
    );
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.Sql/instancePools"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("forwards a validated body for create operations", async () => {
    const { fetch, requests } = mockFetch(() => json(samplePool, 201));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response = await server.callTool("sql_instance_pools_create_or_update", {
      path: poolPath,
      body: samplePool,
    });
    expect(response.status).toBe(201);
    expect(requests[0]?.method).toBe("PUT");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toMatchObject({
      properties: { vCores: 8, licenseType: "LicenseIncluded" },
    });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const createTool = MCP_TOOLS.find(
      (tool) => tool.operationId === "InstancePools_CreateOrUpdate"
    );
    expect(createTool).toBeDefined();
    await expect(createTool?.handler({ path: poolPath })).rejects.toThrow();
    await expect(
      createTool?.handler({
        path: poolPath,
        body: {
          location: "onebox",
          properties: { subnetId: "s", vCores: 1, licenseType: "Bogus" },
        },
      })
    ).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "InstancePools_List");
    await expect(
      listTool?.handler({ path: { subscriptionId: "s" }, unexpected: true })
    ).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("sql_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
