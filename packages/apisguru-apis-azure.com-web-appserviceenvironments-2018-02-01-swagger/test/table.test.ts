import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer, toolName, type FetchLike, type McpTool } from "../src/index";

const SUB = "sub-123";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly body: string | undefined;
}

function mockFetch(responder: (call: Recorded) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return responder(recorded);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Every path placeholder of a template, with a valid sample value. */
function samplePathParams(template: string): Record<string, string> {
  const samples: Record<string, string> = {
    subscriptionId: SUB,
    resourceGroupName: "rg-1",
    name: "ase-1",
    workerPoolName: "wp-1",
    instance: "i-1",
    diagnosticsName: "d-1",
  };
  const params: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    params[key] = samples[key] ?? "x-1";
  }
  return params;
}

/** Smallest input that satisfies a tool's strict schema. */
function minimalInput(tool: McpTool): Record<string, unknown> {
  const input: Record<string, unknown> = samplePathParams(tool.path);
  const shape = (tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape;
  if ("parameters" in shape) {
    input.parameters = tool.operationId === "AppServiceEnvironments_CreateOrUpdate" ? { location: "westus" } : {};
  }
  return input;
}

describe("operation table", () => {
  test("every MCP tool name is derived from its operation id", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(toolName(tool.operationId));
    }
    expect(toolName("AppServiceEnvironments_ListByResourceGroup")).toBe(
      "app_service_environments_list_by_resource_group"
    );
  });

  test("every tool resolves to exactly one SDK endpoint", () => {
    for (const tool of MCP_TOOLS) {
      const matches = SDK_ENDPOINTS.filter(
        (endpoint) => endpoint.operationId === tool.operationId && endpoint.method === tool.method && endpoint.path === tool.path
      );
      expect(matches.length).toBe(1);
    }
  });

  test("tool descriptions carry the operation id and the HTTP route", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description.startsWith(tool.operationId)).toBe(true);
      expect(tool.description.includes(`${tool.method} ${tool.path}`)).toBe(true);
    }
  });

  test("every tool schema has exactly the path placeholders plus apiVersion", () => {
    for (const tool of MCP_TOOLS) {
      const shape = (tool.inputSchema as unknown as { shape: Record<string, unknown> }).shape;
      const keys = Object.keys(shape);
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        expect(keys.includes(match[1] ?? "")).toBe(true);
      }
      expect(keys.includes("apiVersion")).toBe(true);
      expect(keys.includes("unexpected")).toBe(false);
    }
  });
});

describe("generic dispatch", () => {
  test("call() fills path placeholders and the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.call("AppServiceEnvironments_GetWorkerPool", {
      pathParams: { resourceGroupName: "rg-1", name: "ase-1", workerPoolName: "wp-1" },
    });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/ase-1/workerPools/wp-1`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("call() forwards query parameters and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "wp-1" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.call("AppServiceEnvironments_UpdateWorkerPool", {
      pathParams: { resourceGroupName: "rg-1", name: "ase-1", workerPoolName: "wp-1" },
      query: { details: true },
      body: { properties: { workerCount: 2 } },
      apiVersion: "2019-01-01",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.searchParams.get("details")).toBe("true");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { workerCount: 2 } }));
  });

  test("call() rejects an unknown operation id", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.call("AppServiceEnvironments_DoesNotExist")).toThrow("Unknown operation");
  });

  test("call() rejects traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.call("AppServiceEnvironments_Get", { pathParams: { resourceGroupName: "rg-1", name: ".." } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls.length).toBe(0);
  });

  test("call() requires every path parameter of the template", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.call("AppServiceEnvironments_Get", { pathParams: { resourceGroupName: "rg-1" } })).rejects.toThrow(
      "Missing required path parameter: name"
    );
  });
});

describe("table-driven MCP tools", () => {
  test("a delete tool maps forceDelete onto the query string", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("app_service_environments_delete", {
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      name: "ase-1",
      forceDelete: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.get("forceDelete")).toBe("true");
  });

  test("a metrics tool forwards details and the $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    await server.callTool("app_service_environments_list_worker_pool_instance_metrics", {
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      name: "ase-1",
      workerPoolName: "wp-1",
      instance: "i-1",
      details: true,
      filter: "name.value eq 'Cpu'",
    });
    expect(calls[0]?.url.searchParams.get("details")).toBe("true");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name.value eq 'Cpu'");
  });

  test("an update tool sends the parameters object as the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "ase-1" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    await server.callTool("app_service_environments_update", {
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      name: "ase-1",
      parameters: { properties: { frontEndScaleFactor: 3 } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { frontEndScaleFactor: 3 } }));
  });

  test("every tool rejects input missing one required path parameter", () => {
    for (const tool of MCP_TOOLS) {
      const keys = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const partial = minimalInput(tool);
      delete partial[keys[keys.length - 1] ?? ""];
      expect(tool.inputSchema.safeParse(partial).success).toBe(false);
    }
  });

  test("every tool accepts a minimal valid input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(minimalInput(tool)).success).toBe(true);
    }
  });

  test("every tool dispatches to its own endpoint path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, minimalInput(tool));
      expect(result.isError).toBeUndefined();
    }
    expect(calls.length).toBe(MCP_TOOLS.length);
    for (let index = 0; index < MCP_TOOLS.length; index += 1) {
      const tool = MCP_TOOLS[index];
      const call = calls[index];
      expect(call?.method).toBe(tool?.method);
      expect(call?.url.pathname.includes("..")).toBe(false);
      expect(call?.url.searchParams.get("api-version")).toBe("2018-02-01");
    }
  });

  test("an unknown tool name returns an error result", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });
});
