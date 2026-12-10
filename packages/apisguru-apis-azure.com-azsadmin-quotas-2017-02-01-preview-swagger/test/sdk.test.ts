import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  QUOTAS_PATH,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QuotaList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

function decode(text: string | undefined): QuotaList {
  return JSON.parse(text ?? "{}") as QuotaList;
}

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const QUOTA_LIST: QuotaList = {
  nextLink: "",
  value: [
    {
      id: SUBSCRIPTION_ID,
      location: "local",
      name: "local/Unlimited",
      type: "Microsoft.KeyVault/locations/quotas",
      properties: {},
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${QUOTAS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId === "Quotas_List")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("quotasList interpolates path parameters and sends the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.quotasList({ subscriptionId: SUBSCRIPTION_ID, location: "local" });
    expect(result).toEqual(QUOTA_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.local.azurestack.external");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.KeyVault.Admin/locations/local/quotas`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-02-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("quotasList honours a per-call api-version and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/admin/" });
    await client.quotasList({ subscriptionId: "sub-1", location: "west", apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/admin/subscriptions/sub-1/providers/Microsoft.KeyVault.Admin/locations/west/quotas"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUOTA_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotasList({ subscriptionId: "sub", location: "local" })).resolves.toEqual(
      QUOTA_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .quotasList({ subscriptionId: "sub", location: "local" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.quotasList({ subscriptionId: "sub", location: "local" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotasList({ subscriptionId: "sub", location: "local" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.quotasList({ subscriptionId: "sub", location: "local" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/quotas")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => safe.buildPath(QUOTAS_PATH, { subscriptionId: "..", location: "local" })).toThrow(
      "Unsafe path parameter: subscriptionId"
    );
    expect(() => safe.buildPath(QUOTAS_PATH, { subscriptionId: "sub" })).toThrow(
      "Missing required path parameter: location"
    );
    expect(safe.buildPath(QUOTAS_PATH, { subscriptionId: "sub", location: "local" })).toBe(
      `/subscriptions/sub/providers/Microsoft.KeyVault.Admin/locations/local/quotas`
    );
  });

  test("rejects CRLF header injection at request time", async () => {
    const { fetch } = mockFetch(() => json(QUOTA_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.quotasList({ subscriptionId: "sub", location: "local" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${QUOTAS_PATH}`]);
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
    expect(decode(result.content[0]?.text)).toEqual(QUOTA_LIST);
    expect(calls).toHaveLength(1);
  });

  test("quotas_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quotas_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("quotas_list", {
      subscriptionId: "sub",
      location: "local",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-azsadmin-quotas-2017-02-01-preview-swagger");
  });
});
