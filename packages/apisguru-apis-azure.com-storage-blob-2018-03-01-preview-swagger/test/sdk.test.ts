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

const policyScope = { ...containerScope, immutabilityPolicyName: "default" as const };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease"
    );
  });
});

describe("OrchidClient", () => {
  test("listContainers builds the ARM path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "container1644" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listContainers(scope);
    expect(result.value?.[0]?.name).toBe("container1644");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("createContainer sends a JSON body with PUT and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "container1644" }, 201));
    const client = createClient({ fetch, apiVersion: "2019-06-01" });
    const created = await client.createContainer(containerScope, {
      properties: { publicAccess: "Container" },
    });
    expect(created.name).toBe("container1644");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { publicAccess: "Container" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/containers/container1644")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("updateContainer uses PATCH and getContainer uses GET on the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "container1644" }));
    const client = new OrchidClient({ fetch });
    await client.updateContainer(containerScope, { properties: { metadata: { a: "b" } } });
    await client.getContainer(containerScope);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(calls[1]?.url ?? "");
  });

  test("deleteContainer tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteContainer(containerScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("setLegalHold and clearLegalHold post JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ hasLegalHold: true, tags: ["tag1"] }));
    const client = new OrchidClient({ fetch });
    await client.setLegalHold(containerScope, { tags: ["tag1"] });
    await client.clearLegalHold(containerScope, { tags: ["tag1"] });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/setLegalHold")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/clearLegalHold")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: ["tag1"] });
  });

  test("immutability policy operations forward the If-Match ETag", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "default", properties: { immutabilityPeriodSinceCreationInDays: 3 } })
    );
    const client = new OrchidClient({ fetch });
    await client.getImmutabilityPolicy(policyScope, { ifMatch: "\"8d59f830d0c3bf9\"" });
    await client.createOrUpdateImmutabilityPolicy(policyScope, {
      ifMatch: "*",
      body: { properties: { immutabilityPeriodSinceCreationInDays: 3 } },
    });
    await client.deleteImmutabilityPolicy(policyScope, { ifMatch: "*" });
    await client.lockImmutabilityPolicy(containerScope, { ifMatch: "*" });
    await client.extendImmutabilityPolicy(containerScope, { ifMatch: "*" });
    expect(calls[0]?.headers.get("If-Match")).toBe("\"8d59f830d0c3bf9\"");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/immutabilityPolicies/default/lock")).toBe(
      true
    );
    expect(new URL(calls[4]?.url ?? "").pathname.endsWith("/immutabilityPolicies/default/extend")).toBe(
      true
    );
  });

  test("leaseContainer uses the lower-case resourcegroups segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ leaseId: "lease-1" }));
    const client = new OrchidClient({ fetch });
    const response = await client.leaseContainer(containerScope, { action: "Acquire", leaseDuration: -1 });
    expect(response.leaseId).toBe("lease-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers/container1644/lease"
    );
  });

  test("retries 429 honouring Retry-After, then 503 exhaustion surfaces ApiError", async () => {
    const retrying = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch: retrying.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainers(scope)).resolves.toEqual({ value: [] });
    expect(retrying.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const failingClient = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient.listContainers(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getContainer(containerScope)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getContainer(containerScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal and rejects unsafe base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getContainer(containerScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );

    const unsafe = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => unsafe.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const crlf = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.getContainer(containerScope)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getContainer({ ...containerScope, containerName: "" })).rejects.toThrow(
      "Missing required path parameter: containerName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("blob_containers_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "container1644" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "blob_containers_list");
    if (!tool) {
      throw new Error("blob_containers_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"container1644\"}]}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("blob_containers_get", {
      ...containerScope,
      containerName: "x",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("blob_containers_get", containerScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("policy and lease tools forward validated arguments", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/lease") ? json({ leaseId: "lease-9" }) : json({ name: "default" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const policy = await server.callTool("blob_containers_create_or_update_immutability_policy", {
      ...policyScope,
      ifMatch: "*",
      body: { properties: { immutabilityPeriodSinceCreationInDays: 5 } },
    });
    expect(policy.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { immutabilityPeriodSinceCreationInDays: 5 },
    });
    const lease = await server.callTool("blob_containers_lease", {
      ...containerScope,
      body: { action: "Acquire" },
    });
    expect(lease.content[0]?.text).toBe("{\"leaseId\":\"lease-9\"}");
    const invalidLease = await server.callTool("blob_containers_lease", {
      ...containerScope,
      body: { action: "Sideways" },
    });
    expect(invalidLease.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
