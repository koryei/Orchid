import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
  type Pipeline,
  type PipelineListResult,
  type PipelineTemplateDefinitionListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const PIPELINE: Pipeline = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevOps/pipelines/myPipeline",
  location: "South India",
  name: "myPipeline",
  properties: {
    bootstrapConfiguration: {
      template: { id: "ms.vss-continuous-delivery-pipeline-templates.aspnet-windowswebapp" },
    },
    organization: { name: "myPipeline-org" },
    project: { name: "myPipeline-project" },
  },
  tags: { tagKey: "tagvalue" },
  type: "Microsoft.DevOps/pipelines",
};

const PIPELINE_LIST: PipelineListResult = { value: [PIPELINE] };

const OPERATIONS: OperationListResult = {
  value: [{ display: { provider: "Microsoft DevOps", resource: "Pipelines" }, name: "Microsoft.DevOps/pipelines/read" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.DevOps/operations",
      "GET /providers/Microsoft.DevOps/pipelineTemplateDefinitions",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DevOps/pipelines",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DevOps/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("pipelineTemplateDefinitionsList targets the template definitions path", async () => {
    const payload: PipelineTemplateDefinitionListResult = {
      value: [{ id: "template-id", inputs: [{ id: "location", type: "String" }] }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.pipelineTemplateDefinitionsList();
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.DevOps/pipelineTemplateDefinitions");
  });

  test("pipelinesListBySubscription interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE_LIST));
    const client = createClient({ fetch });
    const result = await client.pipelinesListBySubscription({ subscriptionId: "sub id" });
    expect(result).toEqual(PIPELINE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.DevOps/pipelines");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01-preview");
  });

  test("pipelinesListByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE_LIST));
    const client = createClient({ fetch });
    await client.pipelinesListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevOps/pipelines"
    );
  });

  test("pipelinesGet uses GET on the pipeline path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.pipelinesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      pipelineName: "myPipeline",
    });
    expect(result).toEqual(PIPELINE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DevOps/pipelines/myPipeline"
    );
  });

  test("pipelinesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.pipelinesCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", pipelineName: "myPipeline" },
      PIPELINE
    );
    expect(result).toEqual(PIPELINE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PIPELINE);
  });

  test("pipelinesUpdate issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE));
    const client = new OrchidClient({ fetch });
    await client.pipelinesUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", pipelineName: "myPipeline" },
      { tags: { env: "prod" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("pipelinesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.pipelinesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      pipelineName: "myPipeline",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }) : json(PIPELINE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.pipelinesGet({ subscriptionId: "s", resourceGroupName: "rg", pipelineName: "p" })
    ).resolves.toEqual(PIPELINE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DevOps/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.pipelinesGet({ subscriptionId: "", resourceGroupName: "rg", pipelineName: "p" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain("GET /providers/Microsoft.DevOps/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.DevOps/pipelines");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("pipelines_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("pipelines_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("pipelines_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      pipelineName: "p",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pipelines_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PIPELINE_LIST)).fetch }));
    const ok = await server.callTool("pipelines_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PIPELINE_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("pipelines_create_or_update handler sends the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pipelines_create_or_update");
    if (!tool) {
      throw new Error("pipelines_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      pipelineName: "myPipeline",
      body: {
        properties: {
          bootstrapConfiguration: { template: { id: "template-id" } },
          organization: { name: "org" },
          project: { name: "project" },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.project).toEqual({ name: "project" });
  });

  test("pipelines_update rejects a body with unknown keys and accepts tags", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("pipelines_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      pipelineName: "p",
      body: { tags: { a: "b" }, extra: true },
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("pipelines_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      pipelineName: "p",
      body: { tags: { a: "b" } },
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("pipelines_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pipelines_delete");
    if (!tool) {
      throw new Error("pipelines_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      pipelineName: "myPipeline",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
