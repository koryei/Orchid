import { describe, expect, it, test } from "bun:test";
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
  body: string;
  isFormData: boolean;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body,
      isFormData: init?.body instanceof FormData,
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

describe("SDK endpoint manifest", () => {
  test("declares 42 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(42);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(42);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === "/ping")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "PUT" && e.path === "/bulk/{id}/cancel")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPing hits /ping and decodes the Pong payload", async () => {
    const pong = { valid: true, dateTime: "2024-01-01T00:00:00Z", endpoint: "ecwid" };
    const { fetch, calls } = mockFetch(() => json(pong));
    const client = new OrchidClient({ fetch });
    const result = await client.getPing();
    expect(result).toEqual(pong);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.cloud-elements.com/elements/api-v2/ping");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCustomers forwards CEQL pagination params", async () => {
    const customers = [{ id: 1, email: "a@b.c" }];
    const { fetch, calls } = mockFetch(() => json(customers));
    const client = createClient({ fetch });
    const result = await client.getCustomers({ where: "customer_id=15693430", pageSize: 50, fields: "id,email" });
    expect(result).toEqual(customers);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/elements/api-v2/customers");
    expect(url.searchParams.get("where")).toBe("customer_id=15693430");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("fields")).toBe("id,email");
  });

  test("customer CRUD methods use the right verbs, paths and bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/customers/7") && calls.length === 3) {
        return json({ id: 7, email: "x@y.z" });
      }
      if (url.pathname.endsWith("/customers/7") && calls.length === 2) {
        return json({ id: 7 });
      }
      if (url.pathname.endsWith("/customers/7")) {
        return new Response("", { status: 200 });
      }
      return json({ id: 7, email: "new@y.z" });
    });
    const client = new OrchidClient({ fetch });

    await client.createCustomer({ email: "new@y.z" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/customers");
    expect(calls[0]?.body).toBe(JSON.stringify({ email: "new@y.z" }));

    await client.updateCustomerById("7", { email: "x@y.z" });
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.url).toContain("/customers/7");

    await client.getCustomerById("7");
    expect(calls[2]?.method).toBe("GET");

    await client.deleteCustomerById("7");
    expect(calls[3]?.method).toBe("DELETE");
    expect(calls[3]?.url).toContain("/customers/7");
  });

  test("path parameters are URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ objectField: "v" }));
    const client = new OrchidClient({ fetch });
    await client.getObjectNameByObjectId("customers", "a b/c");
    expect(calls[0]?.url).toBe("https://api.cloud-elements.com/elements/api-v2/customers/a%20b%2Fc");
  });

  test("getObjects sends the Elements-Version header when requested", async () => {
    const { fetch, calls } = mockFetch(() => json(["customers", "orders"]));
    const client = new OrchidClient({ fetch });
    const objects = await client.getObjects("Helium");
    expect(objects).toEqual(["customers", "orders"]);
    expect(calls[0]?.headers.get("Elements-Version")).toBe("Helium");
  });

  test("bulk download posts the request body and returns the job descriptor", async () => {
    const job = { id: "42", instance_id: 1, status: "CREATED" };
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new OrchidClient({ fetch });
    const result = await client.createBulkDownload({ objectName: "customers", format: "application/json" });
    expect(result).toEqual(job);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      objectName: "customers",
      format: "application/json",
    });
  });

  test("bulk query sends multipart form data with metadata", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "9" }));
    const client = new OrchidClient({ fetch });
    await client.createBulkQuery({ q: "SELECT * FROM customers" }, { metaData: "{\"fileName\":\"x\"}" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.isFormData).toBe(true);
  });

  test("bulk results return the raw payload with its content type", async () => {
    const { fetch } = mockFetch(
      () => new Response("id,name\n1,Ada", { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getBulkByObjectName("42", "customers");
    expect(result.status).toBe(200);
    expect(result.contentType).toBe("text/csv");
    expect(result.text).toBe("id,name\n1,Ada");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProducts()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  it("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOrders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPing()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getObjects()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPing({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ping")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getPing()).rejects.toThrow(/CRLF|Invalid/);
  });

  test("composes the Authorization header from element token and user secret", async () => {
    const { fetch, calls } = mockFetch(() => json({ valid: true }));
    const client = new OrchidClient({ fetch, elementToken: "tok", userSecret: "sec" });
    await client.getPing();
    expect(calls[0]?.headers.get("Authorization")).toBe("Element tok, User sec");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ping handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ valid: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const ping = tools.find((entry) => entry.name === "ping");
    if (!ping) {
      throw new Error("ping tool missing");
    }
    const result = await ping.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"valid\":true}");
  });

  test("orders_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("orders_get", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("orders_get", { id: "12" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("object_child_search forwards path and page params", async () => {
    const { fetch, calls } = mockFetch(() => json([{ objectField: "a" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("object_child_search", {
      objectName: "customers",
      objectId: "7",
      childObjectName: "orders",
      pageSize: 10,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toContain("/customers/7/orders?pageSize=10");
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(42);
  });
});
