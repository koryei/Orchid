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

const customer = {
  id: "12345",
  company_name: "SpaceX",
  first_name: "Elon",
  last_name: "Musk",
  individual: true,
  status: "active" as const,
};

const listResponse = {
  status_code: 200,
  status: "OK",
  service: "kustomer",
  resource: "customers",
  operation: "all",
  data: [customer],
  meta: { items_on_page: 1, cursors: { next: "cur-2", current: "cur-1", previous: null } },
};

const writeResponse = {
  status_code: 200,
  status: "OK",
  service: "kustomer",
  resource: "customers",
  operation: "add",
  data: { id: "12345" },
};

const clientOptions = {
  apiKey: "test-key",
  appId: "app-id",
  consumerId: "consumer-id",
  serviceId: "kustomer",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /customer-support/customers",
      "POST /customer-support/customers",
      "DELETE /customer-support/customers/{id}",
      "GET /customer-support/customers/{id}",
      "PATCH /customer-support/customers/{id}",
    ]);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(SDK_ENDPOINTS.length);
    expect(ids).toEqual(["customersAll", "customersAdd", "customersDelete", "customersOne", "customersUpdate"]);
  });
});

describe("OrchidClient", () => {
  test("customersAll sends auth headers and pagination query params", async () => {
    const { fetch, calls } = mockFetch(() => json(listResponse));
    const client = createClient({ ...clientOptions, fetch });
    const page = await client.customersAll({ limit: 25, cursor: "cur-1", fields: "id,status" });
    expect(page.data).toHaveLength(1);
    expect(page.meta?.cursors?.next).toBe("cur-2");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/customer-support/customers");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("cursor")).toBe("cur-1");
    expect(url.searchParams.get("fields")).toBe("id,status");
    const headers = calls[0]?.headers;
    expect(headers?.get("Authorization")).toBe("Bearer test-key");
    expect(headers?.get("x-apideck-app-id")).toBe("app-id");
    expect(headers?.get("x-apideck-consumer-id")).toBe("consumer-id");
    expect(headers?.get("x-apideck-service-id")).toBe("kustomer");
    expect(headers?.get("Accept")).toBe("application/json");
  });

  test("customersAdd posts the JSON body and honours a per-call service override", async () => {
    const { fetch, calls } = mockFetch(() => json(writeResponse, 201));
    const client = new OrchidClient({ ...clientOptions, fetch });
    const created = await client.customersAdd({ company_name: "SpaceX", notes: "vip" }, { serviceId: "zendesk" });
    expect(created.data.id).toBe("12345");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("zendesk");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ company_name: "SpaceX", notes: "vip" });
  });

  test("customersOne interpolates and encodes the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...writeResponse, operation: "one", data: customer })
    );
    const client = new OrchidClient({ ...clientOptions, fetch });
    const one = await client.customersOne("id 42", { fields: "id" });
    expect(one.data.id).toBe("12345");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/customer-support/customers/id%2042");
    expect(url.searchParams.get("fields")).toBe("id");
  });

  test("customersUpdate issues PATCH and customersDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json(writeResponse));
    const client = new OrchidClient({ ...clientOptions, fetch });
    await client.customersUpdate("12345", { status: "archived" });
    await client.customersDelete("12345");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/customer-support/customers/12345");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: "archived" });
    expect(calls[1]?.body).toBeUndefined();
  });

  test("rejects unsafe path parameters before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(writeResponse));
    const client = new OrchidClient({ ...clientOptions, fetch });
    await expect(client.customersOne("../admin")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(listResponse)
    );
    const client = new OrchidClient({ ...clientOptions, fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.customersAll()).resolves.toEqual(listResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ ...clientOptions, fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.customersAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ ...clientOptions, fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.customersAll()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ ...clientOptions, fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.customersAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal and rejects cross-origin protocols", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ ...clientOptions, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.customersAll({}, { signal: controller.signal })).rejects.toThrow("aborted");

    const unsafe = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => unsafe.buildUrl("/customer-support/customers")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(listResponse));
    const tools = createMcpTools(new OrchidClient({ ...clientOptions, fetch }));
    const tool = tools.find((entry) => entry.name === "customer_support_customers_all");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ limit: 10, raw: true });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(listResponse);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("raw")).toBe("true");
  });

  test("write handlers reach the right verbs and paths", async () => {
    const { fetch, calls } = mockFetch(() => json(writeResponse));
    const server = createMcpServer(new OrchidClient({ ...clientOptions, fetch }));
    const created = await server.callTool("customer_support_customers_add", {
      customer: { company_name: "SpaceX" },
    });
    const updated = await server.callTool("customer_support_customers_update", {
      id: "12345",
      customer: { status: "archived" },
    });
    const fetched = await server.callTool("customer_support_customers_one", { id: "12345" });
    const removed = await server.callTool("customer_support_customers_delete", { id: "12345" });
    for (const result of [created, updated, fetched, removed]) {
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /customer-support/customers",
      "PATCH /customer-support/customers/12345",
      "GET /customer-support/customers/12345",
      "DELETE /customer-support/customers/12345",
    ]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ ...clientOptions, fetch }));
    const invalid = await server.callTool("customer_support_customers_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const invalidEnum = await server.callTool("customer_support_customers_add", {
      customer: { status: "deleted" },
    });
    expect(invalidEnum.isError).toBe(true);
    const failure = await server.callTool("customer_support_customers_one", { id: "12345" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers everything", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(listResponse)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-apideck.com-customer-support-9.5.0-openapi");
    expect(server.version).toBe("9.5.0");
  });
});
