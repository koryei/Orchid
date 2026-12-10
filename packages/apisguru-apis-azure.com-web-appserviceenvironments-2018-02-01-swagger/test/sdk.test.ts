import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

const BASE = "https://management.azure.com";
const SUB = "sub-123";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  responder: (call: Recorded) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return responder(recorded);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK_ENDPOINTS", () => {
  test("covers every operation of the App Service Environments spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(42);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(42);
    expect(keys.has(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments`)).toBe(true);
    expect(
      keys.has(
        `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}`
      )
    ).toBe(true);
    expect(
      keys.has(
        `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/usages`
      )
    ).toBe(true);
  });

  test("matches the MCP tool catalogue one-to-one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("lists environments for a subscription and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "ase-1", location: "westus" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listEnvironments();
    expect(result.value.length).toBe(1);
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/hostingEnvironments`);
    expect(call?.url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("gets a single environment by resource group and name", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "ase-1", location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const env = await client.getEnvironment({ resourceGroupName: "rg-1", name: "ase-1" });
    expect(env.name).toBe("ase-1");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg-1/providers/Microsoft.Web/hostingEnvironments/ase-1`
    );
  });

  test("creates or updates an environment with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "ase-1", location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateEnvironment(
      { resourceGroupName: "rg-1", name: "ase-1" },
      { location: "westus" }
    );
    expect(created.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
  });

  test("deletes an environment with the forceDelete query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.deleteEnvironment({ resourceGroupName: "rg-1", name: "ase-1" }, true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.get("forceDelete")).toBe("true");
  });

  test("retries on 429 and honours Retry-After", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
      }
      return jsonResponse({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listWorkerPools({ resourceGroupName: "rg-1", name: "ase-1" });
    expect(result.value.length).toBe(0);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for non-retryable failures", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    const failure = client.getWorkerPool({ resourceGroupName: "rg-1", name: "ase-1", workerPoolName: "wp-1" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", { name: "../etc" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("forwards the bearer token and encodes query filters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "tok-abc" });
    await client.listUsages({ resourceGroupName: "rg-1", name: "ase-1" }, "name.value eq 'Metric1'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-abc");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name.value eq 'Metric1'");
  });

  test("resolves a token provider on every request", async () => {
    let counter = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: async () => {
        counter += 1;
        return `tok-${counter}`;
      },
    });
    await client.listMultiRolePools({ resourceGroupName: "rg-1", name: "ase-1" });
    await client.listWorkerPools({ resourceGroupName: "rg-1", name: "ase-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
  });

  test("supports every mutating environment operation", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "POST" ? jsonResponse({ value: [] }, 200) : jsonResponse({ name: "ase-1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const params = { resourceGroupName: "rg-1", name: "ase-1" };
    await client.updateEnvironment(params, { properties: { frontEndScaleFactor: 2 } });
    await client.reboot(params);
    await client.suspend(params);
    await client.resume(params);
    await client.changeVnet(params, { id: "/subscriptions/sub-123/vnet" });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "POST", "POST", "POST", "POST"]);
    expect(calls[1]?.url.pathname.endsWith("/reboot")).toBe(true);
    expect(calls[4]?.url.pathname.endsWith("/changeVirtualNetwork")).toBe(true);
  });
});

describe("MCP tools", () => {
  test("executes a tool handler against a mock transport", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "wp-1" }] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("app_service_environments_list_worker_pools", {
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      name: "ase-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("wp-1");
    expect(calls[0]?.url.pathname).toContain("/workerPools");
  });

  test("returns an error result for invalid input", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const result = await server.callTool("app_service_environments_get", { subscriptionId: "" });
    expect(result.isError).toBe(true);
  });

  test("returns an error result for unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });

  test("lists every tool with a Zod schema", () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const listed = server.listTools();
    expect(listed.length).toBe(42);
    for (const entry of listed) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
