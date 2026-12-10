import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (call: Recorded, index: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const record: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(record);
    return handler(record, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PARENT = "projects/demo/brokers/main";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("GET /v1beta1/{parent}/brokers");
    expect(keys).toContain("POST /v1beta1/{resource}:testIamPermissions");
    expect(keys).toContain("PUT /v1beta1/{parent}/v2/service_instances/{instance_id}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBrokers expands the parent path and forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ brokers: [{ name: PARENT, title: "Main" }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listBrokers({ parent: PARENT, pageSize: 5, pageToken: "tok" });
    expect(result.brokers?.[0]?.title).toBe("Main");
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://servicebroker.googleapis.com");
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${PARENT}/brokers`);
    expect(calls[0]?.url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.url.searchParams.get("pageToken")).toBe("tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBroker posts a JSON body and maps global query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PARENT, title: "Main" }));
    const client = createClient({ fetch });
    const broker = await client.createBroker({
      parent: "projects/demo",
      body: { title: "Main" },
      prettyPrint: true,
      xgafv: "2",
      quotaUser: "bench",
    });
    expect(broker.title).toBe("Main");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/v1beta1/projects/demo/brokers");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ title: "Main" }));
    expect(calls[0]?.url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.url.searchParams.get("quotaUser")).toBe("bench");
  });

  test("createServiceInstance uses PUT with instance_id path and query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ operation: "op-1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createServiceInstance({
      parent: PARENT,
      instanceId: "inst-1",
      acceptsIncomplete: true,
      body: { plan_id: "plan-a", service_id: "svc-a" },
    });
    expect(result.operation).toBe("op-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${PARENT}/v2/service_instances/inst-1`);
    expect(calls[0]?.url.searchParams.get("acceptsIncomplete")).toBe("true");
  });

  test("createBinding encodes the binding id and returns credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ credentials: { user: "u" }, operation: "op-2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createBinding({
      parent: PARENT,
      bindingId: "bind 1",
      body: { plan_id: "p", service_id: "s" },
    });
    expect(result.credentials).toEqual({ user: "u" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${PARENT}/service_bindings/bind%201`);
  });

  test("deleteBinding sends DELETE with optional filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ operation: "op-3" }));
    const client = new OrchidClient({ fetch });
    const name = `${PARENT}/v2/service_instances/inst-1/service_bindings/bind-1`;
    const result = await client.deleteBinding({ name, planId: "plan-a", serviceId: "svc-a" });
    expect(result.operation).toBe("op-3");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${name}`);
    expect(calls[0]?.url.searchParams.get("planId")).toBe("plan-a");
    expect(calls[0]?.url.searchParams.get("serviceId")).toBe("svc-a");
  });

  test("getBinding and getLastOperation hit their distinct paths", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.pathname.endsWith("/last_operation") ? json({ state: "succeeded" }) : json({ deploymentName: "dm" })
    );
    const client = new OrchidClient({ fetch });
    const binding = await client.getBinding({ name: `${PARENT}/service_bindings/b1` });
    expect(binding.deploymentName).toBe("dm");
    const operation = await client.getLastOperation({
      name: `${PARENT}/service_bindings/b1`,
      operation: "op-3",
    });
    expect(operation.state).toBe("succeeded");
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${PARENT}/service_bindings/b1`);
    expect(calls[1]?.url.pathname).toBe(`/v1beta1/${PARENT}/service_bindings/b1/last_operation`);
    expect(calls[1]?.url.searchParams.get("operation")).toBe("op-3");
  });

  test("patchServiceInstance sends PATCH with a service instance body", async () => {
    const { fetch, calls } = mockFetch(() => json({ description: "updated" }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchServiceInstance({
      name: `${PARENT}/v2/service_instances/inst-1`,
      acceptsIncomplete: false,
      body: { parameters: { size: 2 } },
    });
    expect(result.description).toBe("updated");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ parameters: { size: 2 } }));
  });

  test("IAM operations share the resource path with verb suffixes", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.pathname.endsWith(":testIamPermissions")) {
        return json({ permissions: ["servicebroker.brokers.get"] });
      }
      return json({ version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] });
    });
    const client = new OrchidClient({ fetch });
    const resource = PARENT;
    const policy = await client.getIamPolicy({ resource, requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const setPolicy = await client.setIamPolicy({ resource, body: { policy: { version: 3 } } });
    expect(setPolicy.bindings?.[0]?.role).toBe("roles/viewer");
    const permissions = await client.testIamPermissions({ resource, body: { permissions: ["a"] } });
    expect(permissions.permissions).toEqual(["servicebroker.brokers.get"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/v1beta1/${resource}:getIamPolicy`,
      `/v1beta1/${resource}:setIamPolicy`,
      `/v1beta1/${resource}:testIamPermissions`,
    ]);
    expect(calls[0]?.url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[2]?.method).toBe("POST");
  });

  test("listCatalog and listServiceInstances decode their paged envelopes", async () => {
    const { fetch } = mockFetch((call) =>
      call.url.pathname.endsWith("/v2/catalog")
        ? json({ services: [{ id: "svc", name: "svc" }] })
        : json({ instances: [{ instance_id: "inst" }] })
    );
    const client = new OrchidClient({ fetch });
    const catalog = await client.listCatalog({ parent: PARENT });
    expect(catalog.services?.[0]?.id).toBe("svc");
    const instances = await client.listServiceInstances({ parent: PARENT });
    expect(instances.instances?.[0]?.instance_id).toBe("inst");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ brokers: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBrokers({ parent: PARENT })).resolves.toEqual({ brokers: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBrokers({ parent: PARENT }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy({ resource: PARENT })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBrokers({ parent: PARENT })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through a caller supplied signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBrokers({ parent: PARENT }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("blocks unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/{parent}/brokers", { parent: PARENT })).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/v1beta1/{parent}/brokers", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      httpsClient.buildUrl("/v1beta1/{parent}/brokers", { parent: "projects/../../evil" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_brokers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ brokers: [{ title: "Main" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_brokers");
    if (!tool) {
      throw new Error("list_brokers tool missing");
    }
    const result = await tool.handler({ parent: PARENT, pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ brokers: [{ title: "Main" }] }));
    expect(calls[0]?.url.searchParams.get("pageSize")).toBe("2");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_binding", { name: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const failure = await server.callTool("get_binding", { name: `${PARENT}/service_bindings/b1` });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("set_iam_policy passes a validated policy body through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("set_iam_policy", {
      resource: PARENT,
      body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${PARENT}:setIamPolicy`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] },
    });
  });

  test("unknown tools and rejected schemas return error results", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const rejected = await server.callTool("create_binding", { parent: PARENT, bindingId: "" });
    expect(rejected.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

describe("MCP IAM tools", () => {
  test("test_iam_permissions passes validated permissions through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["servicebroker.brokers.get"] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("test_iam_permissions", {
      resource: `${PARENT}`,
      body: { permissions: ["servicebroker.brokers.get"] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ permissions: ["servicebroker.brokers.get"] }));
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`/v1beta1/${PARENT}:testIamPermissions`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["servicebroker.brokers.get"] });
  });

  test("every tool handler is executable end to end against the mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      delete_binding: { name: `${PARENT}/v2/service_instances/i/service_bindings/b` },
      get_binding: { name: `${PARENT}/v2/service_instances/i/service_bindings/b` },
      patch_service_instance: { name: `${PARENT}/v2/service_instances/i` },
      get_last_operation: { name: `${PARENT}/v2/service_instances/i/service_bindings/b` },
      list_bindings: { parent: PARENT },
      list_brokers: { parent: PARENT },
      create_broker: { parent: "projects/demo", body: { title: "t" } },
      list_service_instances: { parent: PARENT },
      create_binding: { parent: PARENT, bindingId: "b1" },
      list_catalog: { parent: PARENT },
      create_service_instance: { parent: PARENT, instanceId: "i1", acceptsIncomplete: true },
      get_iam_policy: { resource: PARENT, requestedPolicyVersion: 3 },
      set_iam_policy: { resource: PARENT, body: { policy: { version: 3 } } },
      test_iam_permissions: { resource: PARENT, body: { permissions: ["p"] } },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(tools.length);
  });
});
