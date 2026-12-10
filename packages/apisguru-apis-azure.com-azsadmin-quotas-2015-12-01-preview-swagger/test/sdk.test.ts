import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Quota,
  type QuotaList,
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

const BASE = "https://adminmanagement.local.azurestack.external";
const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Compute.Admin/locations/local/quotas`;
const ITEM_PATH = `${COLLECTION_PATH}/testQuota`;

const QUOTA: Quota = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Compute.Admin/locations/local/quotas/testQuota`,
  location: "local",
  name: "testQuota",
  type: "Microsoft.Compute.Admin/quotas",
  properties: { availabilitySetCount: 1, coresLimit: 1, virtualMachineCount: 1, vmScaleSetCount: 1 },
};

const QUOTA_LIST: QuotaList = { value: [QUOTA], nextLink: `${BASE}${COLLECTION_PATH}?page=2` };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas`,
      `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Quotas_List",
      "Quotas_Delete",
      "Quotas_Get",
      "Quotas_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("quotasList hits the collection path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" });
    expect(result).toEqual(QUOTA_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("quotasGet honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = createClient({ fetch });
    const result = await client.quotasGet({
      subscriptionId: SUBSCRIPTION_ID,
      location: "local",
      quotaName: "testQuota",
      apiVersion: "2019-08-08-preview",
    });
    expect(result).toEqual(QUOTA);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08-preview");
  });

  test("quotasCreateOrUpdate sends the JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const created = await client.quotasCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      location: "local",
      quotaName: "testQuota",
      body: QUOTA,
    });
    expect(created).toEqual(QUOTA);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(QUOTA);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://example.test");
  });

  test("quotasDelete issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.quotasDelete({ subscriptionId: SUBSCRIPTION_ID, location: "local", quotaName: "testQuota" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUOTA_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" })).resolves.toEqual(
      QUOTA_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" })
      .catch((err: unknown) => err);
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
    await expect(client.quotasGet({ subscriptionId: SUBSCRIPTION_ID, location: "local", quotaName: "q" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(COLLECTION_PATH)).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      safe.quotasGet({ subscriptionId: SUBSCRIPTION_ID, location: "local", quotaName: "../../etc/passwd" })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quotas_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quotas_list");
    if (!tool) {
      throw new Error("quotas_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, location: "local" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUOTA_LIST));
    expect(calls).toHaveLength(1);
  });

  test("quotas_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quotas_create_or_update", {
      subscriptionId: SUBSCRIPTION_ID,
      location: "local",
      quotaName: "testQuota",
      body: QUOTA,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(QUOTA);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("quotas_delete handler reports deletion", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("quotas_delete", {
      subscriptionId: SUBSCRIPTION_ID,
      location: "local",
      quotaName: "testQuota",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quotas_get", { subscriptionId: SUBSCRIPTION_ID, location: "local" });
    expect(invalid.isError).toBe(true);
    const badVersion = await server.callTool("quotas_get", {
      subscriptionId: SUBSCRIPTION_ID,
      location: "local",
      quotaName: "q",
      apiVersion: "not-a-date",
    });
    expect(badVersion.isError).toBe(true);
    const failure = await server.callTool("quotas_get", {
      subscriptionId: SUBSCRIPTION_ID,
      location: "local",
      quotaName: "q",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
