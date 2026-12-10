import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const accountIds = {
  subscriptionId: "0000-1111",
  resourceGroupName: "res9290",
  accountName: "sto1590",
};

const ids = { ...accountIds, containerName: "container1634" };

const CONTAINERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers";
const LEASE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease";

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${CONTAINERS_PATH}`);
    expect(keys).toContain(`POST ${LEASE_PATH}`);
    expect(new Set(keys).size).toBe(15);
  });
});

describe("OrchidClient", () => {
  test("listContainers hits the container collection with api-version", async () => {
    const payload = { value: [{ name: "container1644" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listContainers(accountIds);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/0000-1111/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createContainer sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "container6185" }, 201));
    const client = createClient({ fetch });
    const result = await client.createContainer(ids, {
      properties: { publicAccess: "Container", metadata: { metadata: "true" } },
    });
    expect(result).toEqual({ name: "container6185" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { publicAccess: "Container", metadata: { metadata: "true" } },
    });
  });

  test("extendImmutabilityPolicy forwards If-Match and path placeholders", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const client = new OrchidClient({ fetch, apiVersion: "2019-06-01" });
    await client.extendImmutabilityPolicy(
      ids,
      { properties: { immutabilityPeriodSinceCreationInDays: 100 } },
      { ifMatch: '"8d59f830d0c3bf9"' }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/0000-1111/resourceGroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers/container1634/immutabilityPolicies/default/extend"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("If-Match")).toBe('"8d59f830d0c3bf9"');
  });

  test("leaseContainer targets the lower-case resourcegroups lease path", async () => {
    const { fetch, calls } = mockFetch(() => json({ leaseId: "8698f513" }));
    const client = new OrchidClient({ fetch });
    const result = await client.leaseContainer(ids, { action: "Acquire", leaseDuration: -1 });
    expect(result).toEqual({ leaseId: "8698f513" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/0000-1111/resourcegroups/res9290/providers/Microsoft.Storage/storageAccounts/sto1590/blobServices/default/containers/container1634/lease"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ action: "Acquire", leaseDuration: -1 });
  });

  test("deleteContainer resolves to undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteContainer(ids)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rejects missing path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getContainer({ ...ids, containerName: "" })).rejects.toThrow(
      "Missing path parameter: containerName"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getBlobServiceProperties({ ...accountIds, blobServicesName: "default" })
    ).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getContainer(ids).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listContainers(accountIds)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listContainers(accountIds)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-ms-meta": "a\r\nInjected: 1" } });
    await expect(client.listContainers(accountIds)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listContainers(accountIds, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
  });

  test("container list/get/create/update/delete handlers execute the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/containers") ? json({ value: [] }) : json({ name: "container1634" })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = (name: string) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`missing tool ${name}`);
      }
      return tool;
    };
    await expect(byName("blob_containers_list").handler(accountIds)).resolves.toMatchObject({
      content: [{ type: "text", text: '{"value":[]}' }],
    });
    await byName("blob_containers_get").handler(ids);
    await byName("blob_containers_create").handler({ ...ids, body: {} });
    await byName("blob_containers_update").handler({ ...ids, body: {} });
    await byName("blob_containers_delete").handler(ids);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("legal hold and policy handlers pass bodies and headers through", async () => {
    const { fetch, calls } = mockFetch(() => json({ hasLegalHold: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const set = await server.callTool("blob_containers_set_legal_hold", {
      ...ids,
      body: { tags: ["tag1"] },
    });
    expect(set.isError).toBeUndefined();
    const lock = await server.callTool("blob_containers_lock_immutability_policy", {
      ...ids,
      ifMatch: '"8d57a8a5edb084a"',
    });
    expect(lock.isError).toBeUndefined();
    expect(calls[0]?.url).toContain("/setLegalHold");
    expect(calls[1]?.url).toContain("/immutabilityPolicies/default/lock");
    expect(calls[1]?.headers.get("If-Match")).toBe('"8d57a8a5edb084a"');
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("blob_containers_get", { ...ids, containerName: "ab" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("blob_containers_get", ids);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
