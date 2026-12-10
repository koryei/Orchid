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
  body: string | null;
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

const groupParams = {
  resourceGroupName: "syncgroupcrud-65440",
  serverName: "syncgroupcrud-8475",
  databaseName: "syncgroupcrud-4328",
  syncGroupName: "syncgroupcrud-3187",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("SyncGroups_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("get builds the ARM path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "syncgroupcrud-3187" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", token: "tok" });
    const group = await client.get(groupParams);
    expect(group.name).toBe("syncgroupcrud-3187");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/syncgroupcrud-65440/providers/Microsoft.Sql/servers/syncgroupcrud-8475/databases/syncgroupcrud-4328/syncGroups/syncgroupcrud-3187"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "g" }));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const body = { properties: { conflictResolutionPolicy: "HubWin" as const, interval: -1 } };
    await client.createOrUpdate(groupParams, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("update sends PATCH and delete resolves without a body", async () => {
    const patch = mockFetch(() => json({ name: "g" }));
    const client = new OrchidClient({ fetch: patch.fetch, subscriptionId: "sub-1" });
    await client.update(groupParams, { properties: { interval: 5 } });
    expect(patch.calls[0]?.method).toBe("PATCH");

    const removal = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: removal.fetch, subscriptionId: "sub-1" });
    await expect(deleting.delete(groupParams)).resolves.toBeUndefined();
    expect(removal.calls[0]?.method).toBe("DELETE");
  });

  test("listLogs forwards required query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.listLogs(groupParams, {
      startTime: "2017-01-01T00:00:00",
      endTime: "2017-12-31T00:00:00",
      type: "All",
      continuationToken: "token-1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/logs")).toBe(true);
    expect(url.searchParams.get("startTime")).toBe("2017-01-01T00:00:00");
    expect(url.searchParams.get("endTime")).toBe("2017-12-31T00:00:00");
    expect(url.searchParams.get("type")).toBe("All");
    expect(url.searchParams.get("continuationToken")).toBe("token-1");
  });

  test("listSyncDatabaseIds uses the location-scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "/subscriptions/x" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.listSyncDatabaseIds("westus");
    expect(result.value?.[0]?.id).toBe("/subscriptions/x");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Sql/locations/westus/syncDatabaseIds"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByDatabase(groupParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.triggerSync(groupParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.get(groupParams)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(broken.listHubSchemas(groupParams)).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id and rejects non-http protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.get(groupParams)).rejects.toThrow("subscriptionId is required");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sync_groups_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "syncgroupcrud-3187" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "sync_groups_get");
    if (!tool) {
      throw new Error("sync_groups_get tool missing");
    }
    const result = await tool.handler(groupParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"syncgroupcrud-3187\"}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("sync_groups_get", { ...groupParams, syncGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sync_groups_get", groupParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
