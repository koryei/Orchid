import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DELEGATED_PROVIDERS_PATH,
  DELEGATED_PROVIDER_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionDefinition,
  type SubscriptionList,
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

const PROVIDER: SubscriptionDefinition = {
  delegatedProviderSubscriptionId: "8ab2551d-41e5-489b-9273-1cdf1cbc7dc6",
  displayName: "Default Provider Subscription",
  id: "/subscriptions/8ab2551d-41e5-489b-9273-1cdf1cbc7dc6/providers/Microsoft.Subscriptions.Admin/subscriptions/8ab2551d-41e5-489b-9273-1cdf1cbc7dc6",
  offerId:
    "/subscriptions/8ab2551d-41e5-489b-9273-1cdf1cbc7dc6/resourceGroups/system.global/providers/Microsoft.Subscriptions.Admin/offers/5790469D-0852-480D-AF9F-F4CCE1BB8B62",
  owner: "admin@contoso.com",
  routingResourceManagerType: "Admin",
  state: "Enabled",
  subscriptionId: "8ab2551d-41e5-489b-9273-1cdf1cbc7dc6",
  tenantId: "2b3697e6-a7a2-4cdd-a3d4-f4ef6505cd4f",
};

const PROVIDERS: SubscriptionList = { value: [PROVIDER] };

const SUBSCRIPTION_ID = "8ab2551d-41e5-489b-9273-1cdf1cbc7dc6";
const TARGET = { subscriptionId: SUBSCRIPTION_ID };

const CONCRETE_LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions.Admin/delegatedProviders`;
const CONCRETE_GET_PATH = `${CONCRETE_LIST_PATH}/ServiceAdmin`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${DELEGATED_PROVIDERS_PATH}`,
      `GET ${DELEGATED_PROVIDER_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("delegatedProvidersList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDERS));
    const client = new OrchidClient({ fetch });
    const result = await client.delegatedProvidersList(TARGET);
    expect(result).toEqual(PROVIDERS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("delegatedProvidersGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.delegatedProvidersGet({
      ...TARGET,
      delegatedProvider: "Service Admin",
    });
    expect(result).toEqual(PROVIDER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LIST_PATH}/Service%20Admin`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.delegatedProvidersGet({ ...TARGET, delegatedProvider: "ServiceAdmin" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(PROVIDERS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.delegatedProvidersList(TARGET)).resolves.toEqual(PROVIDERS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.delegatedProvidersList(TARGET).catch((err: unknown) => err);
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
    await expect(client.delegatedProvidersList(TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.delegatedProvidersList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/delegatedProviders")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(
      httpsClient.delegatedProvidersGet({ ...TARGET, delegatedProvider: "../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      httpsClient.delegatedProvidersList({ subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
    expect(() => httpsClient.buildPath("/delegatedProviders/{delegatedProvider}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDERS));
    const client = new OrchidClient({ fetch });
    await expect(client.delegatedProvidersList(TARGET)).resolves.toEqual(PROVIDERS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.delegatedProvidersList(TARGET)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
    await expect(
      client.delegatedProvidersList(TARGET, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${DELEGATED_PROVIDERS_PATH}`,
      `GET ${DELEGATED_PROVIDER_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ServiceAdmin") ? json(PROVIDER) : json(PROVIDERS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "delegated_providers_list");
    const getTool = tools.find((entry) => entry.name === "delegated_providers_get");
    if (!listTool || !getTool) {
      throw new Error("delegated provider tools missing");
    }
    const listResult = await listTool.handler(TARGET);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(PROVIDERS));
    const getResult = await getTool.handler({ ...TARGET, delegatedProvider: "ServiceAdmin" });
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toBe(JSON.stringify(PROVIDER));
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("delegated_providers_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("delegated_providers_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(PROVIDERS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("delegated_providers_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PROVIDERS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(PROVIDERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("delegated_providers_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
