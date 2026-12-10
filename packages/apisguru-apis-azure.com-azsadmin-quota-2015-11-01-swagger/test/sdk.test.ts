import { describe, expect, test } from "bun:test";
import {
  ApiError,
  QUOTAS_PATH,
  QUOTA_PATH,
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

const QUOTA: Quota = {
  id: "/subscriptions/8158498d-27b1-4ccf-9aa1-de0f925731e6/providers/Microsoft.Subscriptions.Admin/locations/local/quotas/delegatedProviderQuota",
  location: "local",
  name: "local/delegatedProviderQuota",
  type: "Microsoft.Subscriptions.Admin/locations/quotas",
  properties: { allowCustomPortalBranding: false },
};

const QUOTAS: QuotaList = {
  nextLink: "https://adminmanagement.local.azurestack.external/next",
  value: [QUOTA],
};

const SUBSCRIPTION_ID = "8158498d-27b1-4ccf-9aa1-de0f925731e6";
const TARGET = { subscriptionId: SUBSCRIPTION_ID, location: "local" };

const CONCRETE_LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions.Admin/locations/local/quotas`;
const CONCRETE_GET_PATH = `${CONCRETE_LIST_PATH}/delegatedProviderQuota`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${QUOTAS_PATH}`, `GET ${QUOTA_PATH}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "Quotas_List",
      "Quotas_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("quotasList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTAS));
    const client = new OrchidClient({ fetch });
    const result = await client.quotasList(TARGET);
    expect(result).toEqual(QUOTAS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("quotasGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.quotasGet({ ...TARGET, quota: "Delegated Provider Quota" });
    expect(result).toEqual(QUOTA);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LIST_PATH}/Delegated%20Provider%20Quota`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.quotasGet({ ...TARGET, quota: "delegatedProviderQuota" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(QUOTAS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotasList(TARGET)).resolves.toEqual(QUOTAS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.quotasList(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.quotasList(TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotasList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(httpsClient.quotasGet({ ...TARGET, quota: "../secrets" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(httpsClient.quotasList({ ...TARGET, location: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/quotas/{quota}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTAS));
    const client = new OrchidClient({ fetch });
    await expect(client.quotasList(TARGET)).resolves.toEqual(QUOTAS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.quotasList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.quotasList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${QUOTAS_PATH}`, `GET ${QUOTA_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/delegatedProviderQuota") ? json(QUOTA) : json(QUOTAS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "quotas_list");
    const getTool = tools.find((entry) => entry.name === "quotas_get");
    if (!listTool || !getTool) {
      throw new Error("quota tools missing");
    }
    const listResult = await listTool.handler(TARGET);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(QUOTAS));
    const getResult = await getTool.handler({ ...TARGET, quota: "delegatedProviderQuota" });
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toBe(JSON.stringify(QUOTA));
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quotas_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("quotas_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(QUOTAS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("quotas_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(QUOTAS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTAS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("quotas_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
