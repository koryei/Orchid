import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SquareApiError, SquareClient, buildUrl } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string | null;
  contentType: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: await request.text(),
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ errors: [{ code: "NOT_FOUND" }] }, { status: 404 });
      }
      if (url.pathname.endsWith("/unavailable")) {
        return Response.json({ errors: [{ code: "UNAVAILABLE" }] }, { status: 503, headers: { "Retry-After": "0" } });
      }
      return Response.json({ ok: true, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): SquareClient {
  return new SquareClient({ baseUrl, token: "sandbox-token", maxRetries: 0, baseDelayMs: 1 });
}

describe("SDK", () => {
  test("exposes every endpoint of the document exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /v2/payments")).toBe(true);
    expect(keys.has("GET /v2/locations/{location_id}/transactions/{transaction_id}")).toBe(true);
    expect(keys.has("DELETE /v2/catalog/object/{object_id}")).toBe(true);
  });

  test("performs a GET with path params, query and bearer auth", async () => {
    recorded.length = 0;
    const result = await client().call<{ ok: boolean }>("GET", "/v2/locations/{location_id}/transactions", {
      pathParams: { location_id: "LOC1" },
      query: { cursor: "abc", limit: 5, skipped: undefined },
    });
    expect(result.ok).toBe(true);
    const hit = recorded[0];
    expect(hit?.method).toBe("GET");
    expect(hit?.path).toBe("/v2/locations/LOC1/transactions");
    expect(hit?.query).toBe("?cursor=abc&limit=5");
    expect(hit?.authorization).toBe("Bearer sandbox-token");
  });

  test("posts a JSON body with the correct content type", async () => {
    recorded.length = 0;
    await client().call("POST", "/v2/payments", { body: { source_id: "cnon:card-nonce", amount_money: { amount: 100 } } });
    const hit = recorded[0];
    expect(hit?.method).toBe("POST");
    expect(hit?.contentType).toBe("application/json");
    expect(JSON.parse(hit?.body ?? "{}")).toEqual({ source_id: "cnon:card-nonce", amount_money: { amount: 100 } });
  });

  test("throws SquareApiError with the status for a failing response", async () => {
    const error = await client()
      .call("GET", "/v2/payments/{payment_id}/missing", { pathParams: { payment_id: "P1" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(SquareApiError);
    expect((error as SquareApiError).status).toBe(404);
  });

  test("retries a retryable 503 response", async () => {
    recorded.length = 0;
    const retrying = new SquareClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await retrying.call("GET", "/v2/payments/unavailable").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(SquareApiError);
    expect(recorded.length).toBe(2);
  });

  test("rejects path traversal and missing path parameters", () => {
    expect(() => buildUrl(baseUrl, "/v2/customers/{customer_id}", { customer_id: "../admin" })).toThrow();
    expect(() => buildUrl(baseUrl, "/v2/customers/{customer_id}", {})).toThrow();
  });

  test("resolves an operation by operationId", async () => {
    recorded.length = 0;
    await client().callOperation("ListLocations");
    expect(recorded[0]?.path).toBe("/v2/locations");
  });
});

describe("MCP", () => {
  test("creates one tool per endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generates required path parameters for templated endpoints", () => {
    const tool = MCP_TOOLS.find((t) => t.method === "POST" && t.path === "/v2/orders/{order_id}/pay");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ path: {} });
    expect(parsed?.success).toBe(false);
    const valid = tool?.inputSchema.safeParse({ path: { order_id: "O1" }, body: { payment_ids: [] } });
    expect(valid?.success).toBe(true);
  });

  test("handler executes the underlying SDK request", async () => {
    recorded.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((t) => t.operationId === "RetrieveLocation");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ path: { location_id: "MAIN" }, query: { include: "all" } });
    expect(result).toEqual({ ok: true, path: "/v2/locations/MAIN" });
    expect(recorded[0]?.query).toBe("?include=all");
  });

  test("handler rejects input that violates the schema", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((t) => t.operationId === "DeleteInvoice");
    expect(tool).toBeDefined();
    await expect(tool?.handler({ path: { invoice_id: 7 } })).rejects.toThrow();
  });
});
