import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, JumpsellerClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  body: string;
  contentType: string | null;
}

const recorded: Recorded[] = [];
let retryHits = 0;
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        body: await request.text(),
        contentType: request.headers.get("content-type"),
      });
      const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
        new Response(JSON.stringify(data), {
          status,
          headers: { "Content-Type": "application/json", ...headers },
        });

      if (url.pathname === "/v1/products.json") {
        return json([{ product: { id: 1, name: "Shirt" } }]);
      }
      if (url.pathname === "/v1/products/42.json") {
        return json({ product: { id: 42, name: "Hat" } });
      }
      if (url.pathname === "/v1/categories.json" && request.method === "POST") {
        return json({ category: { id: 7, name: "New" } });
      }
      if (url.pathname.startsWith("/v1/customers/email/")) {
        return json({ customer: { id: 3 } });
      }
      if (url.pathname === "/v1/retry.json") {
        retryHits += 1;
        return retryHits === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true });
      }
      if (url.pathname === "/v1/missing.json") {
        return json({ message: "Resource absent" }, 404);
      }
      if (url.pathname === "/v1/broken.json") {
        return new Response("{bad-json", { status: 200 });
      }
      return json({ message: "Unhandled route" }, 500);
    },
  });
  baseUrl = `${new URL(server.url).origin}/v1`;
});

afterAll(() => {
  server?.stop(true);
  server = null;
});

function client(extra: Record<string, unknown> = {}): JumpsellerClient {
  return createClient({ baseUrl, login: "store-login", authtoken: "store-token", maxRetries: 0, baseDelayMs: 1, ...extra });
}

describe("SDK endpoint manifest", () => {
  test("table covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(142);
    expect(new Set(keys).size).toBe(142);
    expect(keys).toContain("GET /products.json");
    expect(keys).toContain("PUT /orders/{id}.json");
    expect(keys).toContain("DELETE /customers/{id}/fields/{field_id}");
    expect(keys).toContain("POST /store/create.json");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(142);
  });
});

describe("JumpsellerClient", () => {
  test("GET forwards login, authtoken and extra query parameters", async () => {
    const result = await client().call<{ product: { id: number } }[]>("GET", "/products.json", {
      query: { page: 2, limit: 100 },
    });
    expect(result[0]?.product.id).toBe(1);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/v1/products.json");
    const search = new URLSearchParams(last?.search ?? "");
    expect(search.get("login")).toBe("store-login");
    expect(search.get("authtoken")).toBe("store-token");
    expect(search.get("page")).toBe("2");
    expect(search.get("limit")).toBe("100");
  });

  test("path parameters are substituted and encoded", async () => {
    const result = await client().call<{ product: { id: number } }>("GET", "/products/{id}.json", {
      pathParams: { id: 42 },
    });
    expect(result.product.id).toBe(42);
    expect(recorded[recorded.length - 1]?.path).toBe("/v1/products/42.json");
    const encoded = await client().call("GET", "/customers/email/{email}.json", {
      pathParams: { email: "a b@example.test" },
    });
    expect(encoded).toBeDefined();
    expect(recorded[recorded.length - 1]?.path).toBe("/v1/customers/email/a%20b%40example.test.json");
  });

  test("POST serializes the JSON body with the JSON content type", async () => {
    const result = await client().call<{ category: { id: number } }>("POST", "/categories.json", {
      body: { category: { name: "New" } },
    });
    expect(result.category.id).toBe(7);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.contentType).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ category: { name: "New" } });
  });

  test("callOperation dispatches by operation id", async () => {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.method === "GET" && entry.path === "/products/{id}.json");
    if (!endpoint) throw new Error("endpoint row missing");
    const result = await client().callOperation<{ product: { id: number } }>(endpoint.operationId, {
      pathParams: { id: 42 },
    });
    expect(result.product.id).toBe(42);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    retryHits = 0;
    const result = await client({ maxRetries: 2 }).call<{ ok: boolean }>("GET", "/retry.json");
    expect(result.ok).toBe(true);
    expect(retryHits).toBe(2);
  });

  test("surfaces ApiError with status and parsed body on 404", async () => {
    const error = await client().call("GET", "/missing.json").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "Resource absent" });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    await expect(client().call("GET", "/broken.json")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unresolved path templates and cross-origin base URLs", async () => {
    await expect(client().call("GET", "/products/{id}.json")).rejects.toThrow("Missing path parameter");
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/products.json")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
    const withPath = MCP_TOOLS.find((tool) => tool.path === "/customers/{id}/fields/{field_id}");
    expect(withPath?.inputSchema.safeParse({ id: "1", field_id: "2" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.method === "GET" && entry.path === "/products.json");
    if (!tool) throw new Error("products tool missing");
    const result = await tool.handler({ query: { page: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Shirt");
  });

  test("handler reports invalid input and HTTP failures as tool errors", async () => {
    const serverInstance = createMcpServer(client());
    const productTool = MCP_TOOLS.find((tool) => tool.path === "/products/{id}.json" && tool.method === "GET");
    if (!productTool) throw new Error("product tool missing");
    const invalid = await serverInstance.callTool(productTool.name, {});
    expect(invalid.isError).toBe(true);
    const failure = await serverInstance.callTool(productTool.name, { id: "999" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const ok = await serverInstance.callTool(productTool.name, { id: "42" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("Hat");
  });

  test("unknown tools return an error result", async () => {
    const serverInstance = createMcpServer(client());
    const result = await serverInstance.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(serverInstance.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
