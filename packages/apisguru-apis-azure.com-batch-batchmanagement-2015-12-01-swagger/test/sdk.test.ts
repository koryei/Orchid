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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-batch";
const ACCOUNT = "mybatchaccount";

describe("SDK endpoint manifest", () => {
  test("covers all 19 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate`
    );
  });
});

describe("OrchidClient", () => {
  test("listBatchAccounts sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/a" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listBatchAccounts(SUB)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Batch/batchAccounts`);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLocationQuotas encodes the location segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ accountQuota: 3 }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await expect(client.getLocationQuotas("west us")).resolves.toEqual({ accountQuota: 3 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Batch/locations/west%20us/quotas`
    );
  });

  test("createBatchAccount PUTs the JSON body and reads the account back", async () => {
    const body = { location: "westus", properties: { autoStorage: { storageAccountId: "/sa" } } };
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT, location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createBatchAccount(RG, ACCOUNT, body);
    expect(created.name).toBe(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Batch/batchAccounts/${ACCOUNT}`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateBatchAccount sends PATCH and deleteBatchAccount accepts 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: ACCOUNT }) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.updateBatchAccount(RG, ACCOUNT, { tags: { env: "test" } })).resolves.toEqual({ name: ACCOUNT });
    await expect(client.deleteBatchAccount(RG, ACCOUNT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listApplications forwards maxresults and packages address the nested path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/activate")
        ? new Response(null, { status: 204 })
        : json({ value: [{ id: "app1" }], nextLink: "next" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const listed = await client.listApplications(RG, ACCOUNT, { maxresults: 10 });
    expect(listed.nextLink).toBe("next");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("10");
    await client.activateApplicationPackage(RG, ACCOUNT, "app1", "1.0", { format: "zip" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Batch/batchAccounts/${ACCOUNT}/applications/app1/versions/1.0/activate`
    );
    expect(calls[1]?.method).toBe("POST");
  });

  test("account key operations post to listKeys, regenerateKeys and syncAutoStorageKeys", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/syncAutoStorageKeys")
        ? new Response(null, { status: 204 })
        : json({ primary: "p", secondary: "s" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.getBatchAccountKeys(RG, ACCOUNT)).resolves.toEqual({ primary: "p", secondary: "s" });
    await expect(client.regenerateBatchAccountKey(RG, ACCOUNT, { keyName: "Primary" })).resolves.toEqual({
      primary: "p",
      secondary: "s",
    });
    await expect(client.synchronizeAutoStorageKeys(RG, ACCOUNT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "Primary" });
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/syncAutoStorageKeys")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBatchAccounts(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBatchAccount(RG, ACCOUNT, SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getApplication(RG, ACCOUNT, "app1", SUB)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listBatchAccounts(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/s/providers/Microsoft.Batch/batchAccounts"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listBatchAccounts()).toThrow("subscriptionId");
    expect(() => client.getBatchAccount(RG, "../escape", SUB)).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("batch_account_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT, location: "westus" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "batch_account_get");
    if (!tool) {
      throw new Error("batch_account_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, accountName: ACCOUNT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: ACCOUNT, location: "westus" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Batch/batchAccounts/${ACCOUNT}`
    );
  });

  test("regenerate key handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("batch_account_regenerate_key", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { keyName: "Invalid" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("batch_account_regenerate_key", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { keyName: "Secondary" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
