import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createProductMcpTools } from "../src/mcp";
import { PRODUCT, PRODUCT_ID, PRODUCT_PATH, PRODUCT_SCOPE, SCOPE } from "./import-fix.tmp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | null;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      });
      if (url.pathname.endsWith("/products") && request.method === "GET") {
        return Response.json({ value: [PRODUCT], nextLink: "next" });
      }
      if (url.pathname.endsWith("/apis")) {
        return Response.json({ value: [{ name: "api-1" }] });
      }
      if (url.pathname.endsWith("/policies/policy")) {
        return Response.json({ properties: { value: "<policies />" } });
      }
      if (url.pathname.endsWith("/flaky")) {
        return Response.json({ error: { code: "TooManyRequests" } }, { status: 429, headers: { "Retry-After": "0" } });
      }
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { code: "NotFound" } }, { status: 404 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-7" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json(PRODUCT, { status: request.method === "PUT" ? 201 : 200 });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("OrchidClient", () => {
  test("listProducts sends GET with api-version and returns the page", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl, accessToken: "secret-token" });
    const page = await client.listProducts({ ...SCOPE, top: 5, skip: 2, filter: "name eq 'x'" });
    expect(page.nextLink).toBe("next");
    expect(page.value?.[0]?.name).toBe(PRODUCT_ID);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/products"
    );
    expect(call?.search.get("api-version")).toBe("2022-09-01-preview");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.search.get("$filter")).toBe("name eq 'x'");
    expect(call?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("accept")).toBe("application/json");
  });

  test("createOrUpdateProduct sends a JSON body and If-Match header", async () => {
    calls.length = 0;
    const client = createClient({ baseUrl });
    const created = await client.createOrUpdateProduct({ ...PRODUCT_SCOPE, ifMatch: "*" }, { displayName: "Starter" });
    expect(created.name).toBe(PRODUCT_ID);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.pathname).toBe(PRODUCT_PATH);
    expect(call?.headers.get("if-match")).toBe("*");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { displayName: "Starter" } });
  });

  test("head operations return the ETag header", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    await expect(client.getProductEntityTag(PRODUCT_SCOPE)).resolves.toBe("etag-7");
    await expect(client.getProductTagEntityState({ ...PRODUCT_SCOPE, tagId: "t1" })).resolves.toBe("etag-7");
    await expect(client.checkProductApiExists({ ...PRODUCT_SCOPE, apiId: "api-1" })).resolves.toBe("etag-7");
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD", "HEAD"]);
    expect(calls[1]?.pathname).toBe(`${PRODUCT_PATH}/tags/t1`);
  });

  test("policy, api and delete endpoints build the expected paths", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    const policy = await client.getProductPolicy(PRODUCT_SCOPE);
    expect(policy.properties?.value).toBe("<policies />");
    await client.deleteProduct({ ...PRODUCT_SCOPE, ifMatch: "*", deleteSubscriptions: true });
    await client.addApiToProduct({ ...PRODUCT_SCOPE, apiId: "api-1" });
    expect(calls.map((call) => `${call.method} ${call.pathname}`)).toEqual([
      `GET ${PRODUCT_PATH}/policies/policy`,
      `DELETE ${PRODUCT_PATH}`,
      `PUT ${PRODUCT_PATH}/apis/api-1`,
    ]);
    expect(calls[0]?.search.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[1]?.search.get("deleteSubscriptions")).toBe("true");
  });

  test("retries 429 responses and surfaces ApiError for 404", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const flaky = await client.getProduct({ ...PRODUCT_SCOPE, productId: "flaky" }).catch((error: unknown) => error);
    expect(flaky instanceof ApiError).toBe(true);
    if (flaky instanceof ApiError) {
      expect(flaky.status).toBe(429);
    }
    expect(calls).toHaveLength(2);

    calls.length = 0;
    const missing = await client.getProduct({ ...PRODUCT_SCOPE, productId: "missing" }).catch((error: unknown) => error);
    expect(missing instanceof ApiError).toBe(true);
    if (missing instanceof ApiError) {
      expect(missing.status).toBe(404);
      expect(missing.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection and path traversal", async () => {
    const client = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getProduct(PRODUCT_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    const traversal = new OrchidClient({ baseUrl });
    await expect(traversal.getProduct({ ...SCOPE, productId: "../admin" })).rejects.toThrow("Unsafe path parameter");
  });

  test("resolves a function access token on every request", async () => {
    calls.length = 0;
    let issued = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.getProduct(PRODUCT_SCOPE);
    await client.getProduct(PRODUCT_SCOPE);
    expect(calls.map((call) => call.headers.get("authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_get handler executes the SDK call with validated input", async () => {
    calls.length = 0;
    const tools = createProductMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "product_get");
    if (!tool) {
      throw new Error("product_get tool missing");
    }
    const result = await tool.handler(PRODUCT_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRODUCT));
    expect(calls[0]?.pathname).toBe(PRODUCT_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await mcp.callTool("product_get", { ...SCOPE, productId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("product_get", { ...PRODUCT_SCOPE, productId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
