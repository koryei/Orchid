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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const EXPECTED_ENDPOINTS = [
  "GET /v1beta/accountSummaries",
  "GET /v1beta/accounts",
  "POST /v1beta/accounts:provisionAccountTicket",
  "GET /v1beta/properties",
  "POST /v1beta/properties",
  "POST /v1beta/{account}:searchChangeHistoryEvents",
  "POST /v1beta/{entity}:runAccessReport",
  "DELETE /v1beta/{name}",
  "GET /v1beta/{name}",
  "PATCH /v1beta/{name}",
  "POST /v1beta/{name}:archive",
  "GET /v1beta/{parent}/conversionEvents",
  "POST /v1beta/{parent}/conversionEvents",
  "GET /v1beta/{parent}/customDimensions",
  "POST /v1beta/{parent}/customDimensions",
  "GET /v1beta/{parent}/customMetrics",
  "POST /v1beta/{parent}/customMetrics",
  "GET /v1beta/{parent}/dataStreams",
  "POST /v1beta/{parent}/dataStreams",
  "GET /v1beta/{parent}/firebaseLinks",
  "POST /v1beta/{parent}/firebaseLinks",
  "GET /v1beta/{parent}/googleAdsLinks",
  "POST /v1beta/{parent}/googleAdsLinks",
  "GET /v1beta/{parent}/measurementProtocolSecrets",
  "POST /v1beta/{parent}/measurementProtocolSecrets",
  "POST /v1beta/{property}:acknowledgeUserDataCollection",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccounts sends paging and showDeleted query params with a bearer token", async () => {
    const payload = { accounts: [{ name: "accounts/100", displayName: "Example" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listAccounts({ pageSize: 5, pageToken: "abc", showDeleted: true });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://analyticsadmin.googleapis.com");
    expect(url.pathname).toBe("/v1beta/accounts");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listProperties forwards the filter expression", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: [] }));
    const client = createClient({ fetch });
    await client.listProperties({ filter: "parent:accounts/123" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/properties");
    expect(url.searchParams.get("filter")).toBe("parent:accounts/123");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("createProperty posts a JSON body with content type", async () => {
    const property = { name: "properties/1000", displayName: "My Property", timeZone: "America/Los_Angeles" };
    const { fetch, calls } = mockFetch(() => json(property));
    const client = new OrchidClient({ fetch });
    const created = await client.createProperty({ body: property });
    expect(created).toEqual(property);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(property);
  });

  test("path parameters are substituted for nested resources", async () => {
    const { fetch, calls } = mockFetch(() => json({ dataStreams: [] }));
    const client = new OrchidClient({ fetch });
    await client.listDataStreams({ parent: "properties/1234", pageSize: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/properties/1234/dataStreams");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("custom method verbs keep their action suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.acknowledgeUserDataCollection({
      property: "properties/123",
      body: { acknowledgement: "I acknowledge the terms" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/properties/123:acknowledgeUserDataCollection");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").acknowledgement).toBe("I acknowledge the terms");
  });

  test("delete and patch use the right HTTP verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteGoogleAdsLink({ name: "properties/1/googleAdsLinks/2" });
    await client.patchGoogleAdsLink({ name: "properties/1/googleAdsLinks/2", updateMask: "ads_personalization_enabled" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("PATCH");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("ads_personalization_enabled");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ accounts: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts()).resolves.toEqual({ accounts: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProperties().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccountSummaries()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAccounts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/accounts")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/v1beta/{name}", { name: "../admin" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/v1beta/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...keys].sort()).toEqual([...EXPECTED_ENDPOINTS].sort());
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_accounts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ accounts: [{ name: "accounts/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_accounts");
    if (!tool) {
      throw new Error("list_accounts tool missing");
    }
    const result = await tool.handler({ pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"accounts\":[{\"name\":\"accounts/1\"}]}");
  });

  test("create_measurement_protocol_secret validates input and forwards the body", async () => {
    const created = { name: "properties/1/dataStreams/2/measurementProtocolSecrets/3", displayName: "s" };
    const { fetch, calls } = mockFetch(() => json(created));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_measurement_protocol_secret", { parent: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_measurement_protocol_secret", {
      parent: "properties/1/dataStreams/2",
      body: { displayName: "s" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(created);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/properties/1/dataStreams/2/measurementProtocolSecrets");
  });

  test("handlers report HTTP failures as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_measurement_protocol_secret", {
      name: "properties/1/dataStreams/2/measurementProtocolSecrets/3",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient());
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi");
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
