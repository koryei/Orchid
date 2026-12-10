import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type WorkbookTemplate,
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
    calls.push({
      url: url.toString(),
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

const SUB = "6b643656-33eb-422f-aee8-3ac145d124af";
const RG = "my-resource-group";
const NAME = "my-resource-name";

const sample: WorkbookTemplate = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/workbooktemplates/${NAME}`,
  location: "westus",
  name: NAME,
  type: "microsoft.insights/workbooktemplate",
  properties: {
    author: "Contoso",
    galleries: [{ category: "Failures", name: "Simple Template", order: 100, type: "tsg" }],
    priority: 1,
    templateData: {},
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the workbook template spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates",
      "DELETE /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByResourceGroup calls GET on the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sample] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value).toEqual([sample]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroup/${RG}/providers/microsoft.insights/workbooktemplates`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-10-17-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get resolves the resourceName path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sample));
    const client = createClient({ fetch });
    const template = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(template).toEqual(sample);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroup/${RG}/providers/microsoft.insights/workbooktemplates/${NAME}`
    );
  });

  test("createOrUpdate sends a JSON body over PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(sample, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: sample,
    });
    expect(created).toEqual(sample);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sample);
  });

  test("update sends a PATCH with the patch parameters and custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(sample));
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      apiVersion: "2018-06-17-preview",
      body: { tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-06-17-preview");
  });

  test("delete resolves on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sample)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME })
    ).resolves.toEqual(sample);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME })
    ).rejects.toThrow("Malformed JSON response");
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
      client.get(
        { subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../etc" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(sample));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sample));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workbook_templates_get");
    if (!tool) {
      throw new Error("workbook_templates_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sample);
  });

  test("delete handler reports an empty payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workbook_templates_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("No content");
  });

  test("create handler validates the body and forwards it", async () => {
    const { fetch, calls } = mockFetch(() => json(sample, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("workbook_templates_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { location: "westus", properties: { galleries: [], templateData: {} } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const invalid = await server.callTool("workbook_templates_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { properties: { galleries: [] } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("update handler surfaces HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("workbook_templates_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { tags: { env: "test" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("list handler rejects invalid resource group names", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workbook_templates_list_by_resource_group", {
      subscriptionId: SUB,
      resourceGroupName: "bad/group",
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
