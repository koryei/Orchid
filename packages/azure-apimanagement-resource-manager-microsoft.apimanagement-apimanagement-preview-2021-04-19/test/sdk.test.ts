import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionContract,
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

const SERVICE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const SID = { ...SERVICE, sid: "sid-1" };

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUB_PATH = `${SERVICE_PATH}/{sid}`;

const SERVICE_URL =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/subscriptions";
const SUB_URL = `${SERVICE_URL}/sid-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual(
      [
        `GET ${SERVICE_PATH}`,
        `HEAD ${SUB_PATH}`,
        `GET ${SUB_PATH}`,
        `PUT ${SUB_PATH}`,
        `PATCH ${SUB_PATH}`,
        `DELETE ${SUB_PATH}`,
        `POST ${SUB_PATH}/regeneratePrimaryKey`,
        `POST ${SUB_PATH}/regenerateSecondaryKey`,
        `POST ${SUB_PATH}/listSecrets`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("subscriptionList forwards OData options and the api-version", async () => {
    const collection = { value: [{ id: "1", name: "sub" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.subscriptionList(SERVICE, {
      filter: "state eq 'active'",
      top: 5,
      skip: 2,
    });
    expect(result).toEqual(collection);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SERVICE_URL);
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionGet decodes the entity and resolves the token lazily", async () => {
    const entity: SubscriptionContract = {
      id: "1",
      name: "sid-1",
      properties: { scope: "/apis/a", state: "active" },
    };
    const { fetch, calls } = mockFetch(() => json(entity));
    const client = createClient({ fetch, accessToken: () => "lazy-token" });
    const result = await client.subscriptionGet(SID);
    expect(result).toEqual(entity);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SUB_URL);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer lazy-token");
  });

  test("subscriptionCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "Sub", scope: "/apis/a" } };
    await client.subscriptionCreateOrUpdate({ ...SID, body, ifMatch: "etag-1" }, { notify: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(url.searchParams.get("notify")).toBe("true");
  });

  test("subscriptionUpdate returns the updated contract and subscriptionDelete resolves void", async () => {
    const updated: SubscriptionContract = {
      id: "1",
      properties: { scope: "/apis/a", state: "suspended" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(updated) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionUpdate({
      ...SID,
      ifMatch: "etag-2",
      body: { properties: { state: "suspended" } },
    });
    expect(result).toEqual(updated);
    await expect(client.subscriptionDelete({ ...SID, ifMatch: "etag-2" })).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("subscriptionGetEntityTag exposes the ETag header", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-9" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.subscriptionGetEntityTag(SID)).resolves.toEqual({ etag: "etag-9" });
  });

  test("subscriptionListSecrets and key regeneration hit their routes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ primaryKey: "p", secondaryKey: "s" })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const secrets = await client.subscriptionListSecrets(SID);
    expect(secrets).toEqual({ primaryKey: "p", secondaryKey: "s" });
    await client.subscriptionRegeneratePrimaryKey(SID);
    await client.subscriptionRegenerateSecondaryKey(SID);
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      `POST ${SUB_URL}/listSecrets`,
      `POST ${SUB_URL}/regeneratePrimaryKey`,
      `POST ${SUB_URL}/regenerateSecondaryKey`,
    ]);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.subscriptionList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionGet(SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionGet(SID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.subscriptionGet(SID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols, missing path params and unsafe path values", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")
    ).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() =>
      new OrchidClient().buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../etc" })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.subscriptionGet(SID)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_list");
    if (!tool) {
      throw new Error("subscription_list tool missing");
    }
    const result = await tool.handler({ ...SERVICE, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("subscription_list_secrets returns keys and validates input", async () => {
    const { fetch } = mockFetch(() => json({ primaryKey: "p", secondaryKey: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("subscription_list_secrets", SID);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"primaryKey":"p","secondaryKey":"s"}');
    const invalid = await server.callTool("subscription_list_secrets", { ...SID, top: 3 });
    expect(invalid.isError).toBe(true);
  });

  test("subscription_delete requires ifMatch and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 412));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const missing = await server.callTool("subscription_delete", SID);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("subscription_delete", { ...SID, ifMatch: "etag-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("subscription_update sends the body through the PATCH route", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscription_update", {
      ...SID,
      ifMatch: "etag-3",
      body: { properties: { displayName: "Renamed" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-3");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Renamed" } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
