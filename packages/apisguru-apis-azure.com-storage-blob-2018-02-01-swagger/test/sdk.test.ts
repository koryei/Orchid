import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BlobContainer,
  type FetchLike,
  type ListContainerItems,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "res9290",
  accountName: "sto1590",
};

const containerScope = { ...scope, containerName: "container1644" };

const routePrefix =
  "/subscriptions/sub-1/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers";

const templatePrefix =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers";

const leasePath =
  "/subscriptions/sub-1/resourcegroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers/container1644/lease";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`GET ${templatePrefix}`);
    expect(keys).toContain(`DELETE ${templatePrefix}/{containerName}`);
    expect(keys).toContain(`GET ${templatePrefix}/{containerName}`);
    expect(keys).toContain(`PATCH ${templatePrefix}/{containerName}`);
    expect(keys).toContain(`PUT ${templatePrefix}/{containerName}`);
    expect(keys).toContain(`POST ${templatePrefix}/{containerName}/clearLegalHold`);
    expect(keys).toContain(`POST ${templatePrefix}/{containerName}/setLegalHold`);
    expect(keys).toContain(`DELETE ${templatePrefix}/{containerName}/immutabilityPolicies/{immutabilityPolicyName}`);
    expect(keys).toContain(`GET ${templatePrefix}/{containerName}/immutabilityPolicies/{immutabilityPolicyName}`);
    expect(keys).toContain(`PUT ${templatePrefix}/{containerName}/immutabilityPolicies/{immutabilityPolicyName}`);
    expect(keys).toContain(`POST ${templatePrefix}/{containerName}/immutabilityPolicies/default/extend`);
    expect(keys).toContain(`POST ${templatePrefix}/{containerName}/immutabilityPolicies/default/lock`);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("BlobContainers_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listContainers performs GET with api-version and bearer auth", async () => {
    const payload: ListContainerItems = {
      value: [{ name: "container1644", properties: { publicAccess: "Container" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listContainers(scope);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(routePrefix);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createContainer sends PUT with a JSON body", async () => {
    const body: BlobContainer = { properties: { publicAccess: "None" } };
    const { fetch, calls } = mockFetch(() => json({ name: "container1644", ...body }, 201));
    const client = createClient({ fetch });
    const created = await client.createContainer({ ...containerScope, body });
    expect(created.name).toBe("container1644");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${routePrefix}/container1644`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateContainer uses PATCH and deleteContainer resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "container1644" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateContainer({ ...containerScope, body: { properties: {} } });
    expect(updated.name).toBe("container1644");
    const deleted = await client.deleteContainer(containerScope);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("immutability policy calls forward If-Match and the policy path", async () => {
    const policy = { name: "default", properties: { immutabilityPeriodSinceCreationInDays: 5 } };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    await client.getImmutabilityPolicy({ ...containerScope, ifMatch: '"8d59f828e64b75c"' });
    await client.lockImmutabilityPolicy({ ...containerScope, ifMatch: '"8d59f825b721dd3"' });
    await client.extendImmutabilityPolicy({ ...containerScope, ifMatch: "*" });
    const policyBase = `${routePrefix}/container1644/immutabilityPolicies`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${policyBase}/default`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("If-Match")).toBe('"8d59f828e64b75c"');
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${policyBase}/default/lock`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${policyBase}/default/extend`);
    expect(calls[2]?.headers.get("If-Match")).toBe("*");
  });

  test("leaseContainer posts to the lower-case resourcegroups lease path", async () => {
    const { fetch, calls } = mockFetch(() => json({ leaseId: "8698f513", leaseTimeSeconds: "0" }));
    const client = new OrchidClient({ fetch });
    const lease = await client.leaseContainer({
      ...containerScope,
      body: { action: "Acquire", leaseDuration: -1 },
    });
    expect(lease.leaseId).toBe("8698f513");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(leasePath);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ action: "Acquire", leaseDuration: -1 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainers(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getContainer(containerScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listContainers(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getContainer(containerScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const pending = client.listContainers(scope, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and appends query parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/containers")).toThrow("Unsupported protocol");
    const https = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    expect(https.buildUrl("/x", { "api-version": "2018-02-01", skip: undefined }).search).toBe(
      "?api-version=2018-02-01"
    );
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "ok" }, maxRetries: 0 });
    await expect(client.getContainer({ ...containerScope, containerName: "../../secrets" })).rejects.toThrow(
      "Invalid path parameter"
    );
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.getContainer(containerScope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_containers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "container1644" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_containers");
    if (!tool) {
      throw new Error("list_containers tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"container1644"}]}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_container", { ...containerScope, containerName: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_container", containerScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lock_immutability_policy requires If-Match and calls the lock endpoint", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ properties: { immutabilityPeriodSinceCreationInDays: 3 } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("lock_immutability_policy", containerScope);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("lock_immutability_policy", { ...containerScope, ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${routePrefix}/container1644/immutabilityPolicies/default/lock`
    );
  });

  test("delete_container handler returns a null payload on 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_container", containerScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
