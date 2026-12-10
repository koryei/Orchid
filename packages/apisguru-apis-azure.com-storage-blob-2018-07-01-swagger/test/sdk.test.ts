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

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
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
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "res9290",
  accountName: "sto1590",
};

const containerScope = { ...scope, containerName: "container1644" };

const policyScope = { ...containerScope, immutabilityPolicyName: "default" as const };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Storage Blob spec", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listContainers expands path parameters and sets api-version", async () => {
    const payload = { value: [{ name: "container1644", properties: { publicAccess: "Container" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listContainers(scope);

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(
      `/subscriptions/${scope.subscriptionId}/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers`
    );
    expect(call?.url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("createContainer sends a JSON body and honours a custom apiVersion", async () => {
    const container = { properties: { publicAccess: "None", metadata: { owner: "team" } } };
    const { fetch, calls } = mockFetch(() => json({ name: "container1644", ...container }, 201));
    const client = createClient({ fetch });
    const created = await client.createContainer({ ...containerScope, apiVersion: "2021-04-01" }, container);

    expect(created.name).toBe("container1644");
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url.searchParams.get("api-version")).toBe("2021-04-01");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(container);
  });

  test("getContainer, updateContainer and deleteContainer hit the container path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ name: "container1644", properties: {} })
    );
    const client = new OrchidClient({ fetch });
    await client.getContainer(containerScope);
    await client.updateContainer(containerScope, { properties: { metadata: { a: "b" } } });
    const deleted = await client.deleteContainer(containerScope);

    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname.endsWith("/containers/container1644")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { metadata: { a: "b" } } });
  });

  test("legal hold helpers post their bodies to the dedicated sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ hasLegalHold: true, tags: ["tag1"] }));
    const client = new OrchidClient({ fetch });
    await client.setLegalHold(containerScope, { tags: ["tag1"] });
    await client.clearLegalHold(containerScope, { tags: ["tag1"] });

    expect(calls[0]?.url.pathname.endsWith("/containers/container1644/setLegalHold")).toBe(true);
    expect(calls[1]?.url.pathname.endsWith("/containers/container1644/clearLegalHold")).toBe(true);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("immutability policy helpers forward If-Match and the policy body", async () => {
    const policy = { properties: { immutabilityPeriodSinceCreationInDays: 100 } };
    const { fetch, calls } = mockFetch(() => json({ etag: "\"8d57a8b2ff50332\"", ...policy }));
    const client = new OrchidClient({ fetch });
    await client.extendImmutabilityPolicy(containerScope, "\"etag-1\"", policy);
    await client.lockImmutabilityPolicy(containerScope, "\"etag-2\"");
    await client.getImmutabilityPolicy(policyScope, { ifMatch: "\"etag-3\"" });
    await client.createOrUpdateImmutabilityPolicy(policyScope, policy, { ifMatch: "\"etag-4\"" });
    await client.deleteImmutabilityPolicy(policyScope, "\"etag-5\"");

    expect(calls).toHaveLength(5);
    expect(calls[0]?.url.pathname.endsWith("/immutabilityPolicies/default/extend")).toBe(true);
    expect(calls[1]?.url.pathname.endsWith("/immutabilityPolicies/default/lock")).toBe(true);
    expect(calls.map((call) => call.headers.get("If-Match"))).toEqual([
      "\"etag-1\"",
      "\"etag-2\"",
      "\"etag-3\"",
      "\"etag-4\"",
      "\"etag-5\"",
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "GET", "PUT", "DELETE"]);
  });

  test("blob service property helpers use the BlobServicesName path segment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "default", properties: { defaultServiceVersion: "2017-07-29" } })
    );
    const client = new OrchidClient({ fetch });
    await client.getBlobServiceProperties(scope);
    await client.setBlobServiceProperties(scope, { properties: { deleteRetentionPolicy: { enabled: true } } });

    expect(calls[0]?.url.pathname.endsWith("/blobServices/default")).toBe(true);
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { deleteRetentionPolicy: { enabled: true } } });
  });

  test("leaseContainer posts to the lower-case resourcegroups lease path", async () => {
    const { fetch, calls } = mockFetch(() => json({ leaseId: "8698f513-fa75-44a1-b8eb-30ba336af27d" }));
    const client = new OrchidClient({ fetch });
    const lease = await client.leaseContainer(containerScope, { action: "Acquire", leaseDuration: -1 });

    expect(lease.leaseId).toBe("8698f513-fa75-44a1-b8eb-30ba336af27d");
    expect(calls[0]?.url.pathname).toContain("/resourcegroups/res9290/");
    expect(calls[0]?.url.pathname.endsWith("/containers/container1644/lease")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ action: "Acquire", leaseDuration: -1 });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainers(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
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
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getContainer(containerScope)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listContainers(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listContainers(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient();
    await expect(client.getContainer({ ...containerScope, containerName: "" })).rejects.toThrow(
      "Missing path parameter: containerName"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/containers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-ms-meta": "a\r\nInjected: 1" } });
    await expect(client.listContainers(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "container1644" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "blob_containers_list");
    if (!tool) {
      throw new Error("blob_containers_list tool missing");
    }
    const result = await tool.handler(scope);

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"container1644\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("blob_containers_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("blob_containers_get", containerScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lease tool forwards a validated lease request", async () => {
    const { fetch, calls } = mockFetch(() => json({ leaseId: "lease-1", leaseTimeSeconds: "60" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("blob_containers_lease", {
      ...containerScope,
      leaseRequest: { action: "Break", breakPeriod: 15 },
    });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ leaseId: "lease-1", leaseTimeSeconds: "60" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ action: "Break", breakPeriod: 15 });

    const rejected = await server.callTool("blob_containers_lease", {
      ...containerScope,
      leaseRequest: { action: "Invalid" },
    });
    expect(rejected.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
