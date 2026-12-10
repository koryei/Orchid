import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionCollection,
  type SubscriptionContract,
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const SID = "testsub";

const SUBSCRIPTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION = `${SUBSCRIPTIONS}/{sid}`;
const REGENERATE_PRIMARY = `${SUBSCRIPTION}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY = `${SUBSCRIPTION}/regenerateSecondaryKey`;

const REAL_SUBSCRIPTIONS = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/subscriptions`;
const REAL_SUBSCRIPTION = `${REAL_SUBSCRIPTIONS}/${SID}`;

const SUBSCRIPTION_ENTITY: SubscriptionContract = {
  id: REAL_SUBSCRIPTION,
  name: SID,
  type: "Microsoft.ApiManagement/service/subscriptions",
  properties: {
    displayName: "testsub",
    state: "submitted",
    productId: `${REAL_SUBSCRIPTIONS.replace("/subscriptions", "/products")}/5600b59475ff190048060002`,
    userId: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/users/57127d485157a511ace86ae7`,
    primaryKey: "primary-key",
    secondaryKey: "secondary-key",
  },
};

const SUBSCRIPTION_PAGE: SubscriptionCollection = { nextLink: "", value: [SUBSCRIPTION_ENTITY] };

const SERVICE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const SUBSCRIPTION_PARAMS = { ...SERVICE_PARAMS, sid: SID };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SUBSCRIPTIONS}`,
      `DELETE ${SUBSCRIPTION}`,
      `GET ${SUBSCRIPTION}`,
      `HEAD ${SUBSCRIPTION}`,
      `PATCH ${SUBSCRIPTION}`,
      `PUT ${SUBSCRIPTION}`,
      `POST ${REGENERATE_PRIMARY}`,
      `POST ${REGENERATE_SECONDARY}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Subscription_List",
      "Subscription_Delete",
      "Subscription_Get",
      "Subscription_GetEntityTag",
      "Subscription_Update",
      "Subscription_CreateOrUpdate",
      "Subscription_RegeneratePrimaryKey",
      "Subscription_RegenerateSecondaryKey",
    ]);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscriptions collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.list(SERVICE_PARAMS);
    expect(result.value?.[0]?.name).toBe(SID);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(REAL_SUBSCRIPTIONS);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter, top and skip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list({ ...SERVICE_PARAMS, filter: "state eq 'active'", top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get retrieves a single subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_ENTITY));
    const client = new OrchidClient({ fetch });
    const result = await client.get(SUBSCRIPTION_PARAMS);
    expect(result.properties?.state).toBe("submitted");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_SUBSCRIPTION);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag(SUBSCRIPTION_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_SUBSCRIPTION);
  });

  test("delete sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({ ...SUBSCRIPTION_PARAMS, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_SUBSCRIPTION);
  });

  test("update sends PATCH with a JSON body, If-Match and notify", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      ...SUBSCRIPTION_PARAMS,
      ifMatch: "*",
      notify: true,
      body: { properties: { displayName: "renamed" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
  });

  test("createOrUpdate sends PUT and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_ENTITY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      ...SUBSCRIPTION_PARAMS,
      body: { properties: { displayName: "testsub" } },
    });
    expect(created.id).toBe(REAL_SUBSCRIPTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "testsub" } });
  });

  test("regenerate key operations issue POST requests", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.regeneratePrimaryKey(SUBSCRIPTION_PARAMS);
    await client.regenerateSecondaryKey(SUBSCRIPTION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_SUBSCRIPTION}/regeneratePrimaryKey`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REAL_SUBSCRIPTION}/regenerateSecondaryKey`);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_PAGE));
    const client = new OrchidClient({ fetch });
    await client.list(SERVICE_PARAMS, { apiVersion: "2019-12-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(SUBSCRIPTION_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.list(SERVICE_PARAMS);
    expect(result).toEqual(SUBSCRIPTION_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(SUBSCRIPTION_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(SUBSCRIPTION_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.list({ ...SERVICE_PARAMS, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
    await expect(client.get({ ...SUBSCRIPTION_PARAMS, sid: "../../x" })).rejects.toThrow(
      "Invalid sid"
    );
    await expect(client.list({ ...SERVICE_PARAMS, serviceName: "/evil" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.list({ ...SERVICE_PARAMS, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
    await expect(client.delete({ ...SUBSCRIPTION_PARAMS, sid: "-bad-", ifMatch: "*" })).rejects.toThrow(
      "Invalid sid"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.list(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(SUBSCRIPTION_ENTITY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscription_get", SUBSCRIPTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(SID);
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("subscription_delete", SUBSCRIPTION_PARAMS);
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("subscription_delete", {
      ...SUBSCRIPTION_PARAMS,
      ifMatch: "*",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SUBSCRIPTION_ENTITY, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("subscription_create_or_update", {
      ...SUBSCRIPTION_PARAMS,
      body: { properties: { displayName: "testsub" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("subscription_update", {
      ...SUBSCRIPTION_PARAMS,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
  });

  test("regenerate key tools dispatch POST requests", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(
      (await server.callTool("subscription_regenerate_primary_key", SUBSCRIPTION_PARAMS)).isError
    ).toBeUndefined();
    expect(
      (await server.callTool("subscription_regenerate_secondary_key", SUBSCRIPTION_PARAMS)).isError
    ).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("subscription_get", SUBSCRIPTION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
