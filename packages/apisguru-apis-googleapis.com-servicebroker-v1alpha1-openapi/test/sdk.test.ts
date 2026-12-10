import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceBrokerClient,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const PARENT = "projects/demo/brokers/broker";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /v1alpha1/{name}",
      "GET /v1alpha1/{parent}/service_bindings",
      "GET /v1alpha1/{parent}/service_instances",
      "GET /v1alpha1/{parent}/v2/catalog",
      "DELETE /v1alpha1/{parent}/v2/service_instances/{instanceId}",
      "GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/last_operation",
      "GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}",
      "GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}/last_operation",
      "PUT /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{binding_id}",
      "PATCH /v1alpha1/{parent}/v2/service_instances/{instance_id}",
      "PUT /v1alpha1/{parent}/v2/service_instances/{instance_id}",
      "GET /v1alpha1/{resource}:getIamPolicy",
      "POST /v1alpha1/{resource}:setIamPolicy",
      "POST /v1alpha1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ServiceBrokerClient", () => {
  test("getServiceInstance encodes the resource name and defaults to the documented host", async () => {
    const { fetch, calls } = mockFetch(() => json({ instance_id: "i-1" }));
    const client = new ServiceBrokerClient({ fetch });
    const result = await client.getServiceInstance(`${PARENT}/service_instances/i-1`);
    expect(result).toEqual({ instance_id: "i-1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://servicebroker.googleapis.com/v1alpha1/projects/demo/brokers/broker/service_instances/i-1"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listCatalog forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    await client.listCatalog(PARENT, { pageSize: 10, pageToken: "tok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1alpha1/${PARENT}/v2/catalog`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("createServiceBinding sends a JSON body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operation: "op-1" }));
    const client = new ServiceBrokerClient({ fetch, accessToken: "token-abc" });
    await client.createServiceBinding(
      PARENT,
      "inst-1",
      "bind-1",
      { service_id: "svc", plan_id: "plan", binding_id: "bind-1" },
      { acceptsIncomplete: true }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1alpha1/${PARENT}/v2/service_instances/inst-1/service_bindings/bind-1`);
    expect(url.searchParams.get("acceptsIncomplete")).toBe("true");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      service_id: "svc",
      plan_id: "plan",
      binding_id: "bind-1",
    });
  });

  test("deleteServiceInstance uses DELETE with plan and service ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ operation: "op-2" }));
    const client = new ServiceBrokerClient({ fetch });
    await client.deleteServiceInstance(PARENT, "inst-1", { planId: "p", serviceId: "s" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe(`/v1alpha1/${PARENT}/v2/service_instances/inst-1`);
    expect(url.searchParams.get("planId")).toBe("p");
    expect(url.searchParams.get("serviceId")).toBe("s");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new ServiceBrokerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCatalog(PARENT)).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ServiceBrokerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServiceInstances(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new ServiceBrokerClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy("projects/demo")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ServiceBrokerClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceBindings(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ServiceBrokerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCatalog(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and keeps requests on the configured origin", () => {
    expect(() => new ServiceBrokerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new ServiceBrokerClient();
    const url = client.buildUrl("/v1alpha1/projects/demo");
    expect(url.origin).toBe("https://servicebroker.googleapis.com");
    expect(url.pathname).toBe("/v1alpha1/projects/demo");
  });

  test("rejects missing or unsafe path parameters", async () => {
    const client = new ServiceBrokerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getServiceInstance("")).rejects.toThrow("Missing path parameter");
    await expect(client.getServiceInstance("projects/../secret")).rejects.toThrow(
      "Invalid path parameter value"
    );
    await expect(client.getServiceInstance("projects/de\r\nmo")).rejects.toThrow(
      "Invalid path parameter value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("catalog_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ name: "svc" }] }));
    const tools = createMcpTools(new ServiceBrokerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "catalog_list");
    if (!tool) {
      throw new Error("catalog_list tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"services":[{"name":"svc"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("service_instances_create validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const server = createMcpServer(new ServiceBrokerClient({ fetch }));
    const invalid = await server.callTool("service_instances_create", { parent: PARENT });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_instances_create", {
      parent: PARENT,
      instanceId: "inst-1",
      body: { service_id: "svc" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("binding last operation requires bindingId", async () => {
    const { fetch } = mockFetch(() => json({ state: "succeeded" }));
    const server = createMcpServer(new ServiceBrokerClient({ fetch }));
    const missing = await server.callTool("service_bindings_last_operation", {
      parent: PARENT,
      instanceId: "inst-1",
    });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("service_bindings_last_operation", {
      parent: PARENT,
      instanceId: "inst-1",
      bindingId: "bind-1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"state":"succeeded"}');
  });

  test("iam_policy_set posts the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ etag: "abc", version: 3 }));
    const server = createMcpServer(new ServiceBrokerClient({ fetch }));
    const result = await server.callTool("iam_policy_set", {
      resource: "projects/demo",
      body: { policy: { version: 3 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/projects/demo:setIamPolicy");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 3 } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ServiceBrokerClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
