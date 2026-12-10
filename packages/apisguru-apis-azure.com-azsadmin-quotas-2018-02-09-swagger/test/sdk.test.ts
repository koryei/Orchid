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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const LOCATION = "local";
const QUOTA_NAME = "testQuotaCreateUpdateDelete";
const QUOTAS_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Compute.Admin/locations/${LOCATION}/quotas`;
const QUOTA_PATH = `${QUOTAS_PATH}/${QUOTA_NAME}`;

const QUOTA = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Compute.Admin/locations/${LOCATION}/quotas/${QUOTA_NAME}`,
  location: LOCATION,
  name: QUOTA_NAME,
  properties: {
    availabilitySetCount: 1,
    coresLimit: 1,
    maxAllocationPremiumManagedDisksAndSnapshots: 1024,
    maxAllocationStandardManagedDisksAndSnapshots: 1024,
    virtualMachineCount: 1,
    vmScaleSetCount: 1,
  },
  type: "Microsoft.Compute.Admin/quotas",
};

const QUOTA_LIST = { value: [QUOTA] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas`,
      `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("quotasList hits the quotas collection with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result).toEqual(QUOTA_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(QUOTAS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-02-09");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("quotasGet encodes path segments and honours api-version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = createClient({ fetch });
    const result = await client.quotasGet({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      quotaName: "Default Quota",
      apiVersion: "2019-08-08-preview",
    });
    expect(result).toEqual(QUOTA);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${QUOTAS_PATH}/Default%20Quota`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("quotasCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = new OrchidClient({ fetch, headers: { "x-ms-client-request-id": "abc" } });
    const result = await client.quotasCreateOrUpdate({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      quotaName: QUOTA_NAME,
      body: QUOTA,
    });
    expect(result).toEqual(QUOTA);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname).toBe(QUOTA_PATH);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(call?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(call?.body ?? "{}")).toEqual(QUOTA);
  });

  test("quotasDelete resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.quotasDelete({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION, quotaName: QUOTA_NAME })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(QUOTA_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUOTA_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })
    ).resolves.toEqual(QUOTA_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .quotasGet({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION, quotaName: QUOTA_NAME })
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
    await expect(
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })
    ).rejects.toThrow("Malformed JSON response");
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
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl(QUOTAS_PATH)).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("//evil.test/quotas")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_LIST));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(
      client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
      `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}`,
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
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUOTA_LIST));
    expect(calls).toHaveLength(1);
  });

  test("quotas_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quotas_create_or_update");
    if (!tool) {
      throw new Error("quotas_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      quotaName: QUOTA_NAME,
      body: QUOTA,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(QUOTA);
  });

  test("quotas_delete handler reports deletion", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quotas_delete");
    if (!tool) {
      throw new Error("quotas_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      quotaName: QUOTA_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`Deleted quota ${QUOTA_NAME}`);
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quotas_list", { subscriptionId: "", location: LOCATION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quotas_list", { subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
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
