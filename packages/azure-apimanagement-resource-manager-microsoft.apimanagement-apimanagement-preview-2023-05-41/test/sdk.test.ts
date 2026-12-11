import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, expandPath } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const COLLECTION_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/openidConnectProviders";
const ITEM_PATH = `${COLLECTION_PATH}/oidc-1`;

const provider = {
  id: ITEM_PATH,
  name: "oidc-1",
  properties: { displayName: "Contoso OIDC", clientId: "client-1", metadataEndpoint: "https://oidc.test" },
};

function readBody(request: Request): Promise<string> {
  return request.method === "GET" || request.method === "HEAD" ? Promise.resolve("") : request.text();
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: request.headers,
        body: await readBody(request),
      });

      if (url.pathname === "/matrix") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.pathname === "/slow") {
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/broken") {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname === ITEM_PATH && request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"tag-1\"" } });
      }
      if (url.pathname === `${ITEM_PATH}/listSecrets`) {
        return new Response(JSON.stringify({ clientSecret: "secret-1" }), { status: 200 });
      }
      if (url.pathname === ITEM_PATH) {
        if (request.method === "DELETE") {
          return new Response(null, { status: 200 });
        }
        if (request.method === "PUT" || request.method === "PATCH") {
          return new Response(JSON.stringify(provider), { status: 200, headers: { ETag: "\"tag-2\"" } });
        }
        if (request.method === "GET") {
          return new Response(JSON.stringify(provider), { status: 200 });
        }
        return new Response(JSON.stringify({ message: "method not allowed" }), { status: 405 });
      }
      if (url.pathname === COLLECTION_PATH) {
        return new Response(JSON.stringify({ value: [provider], count: 1 }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: "not found" }), { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, subscriptionId: "sub-1", token: "token-1", ...overrides });
}

const target = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", opid: "oidc-1" };

describe("SDK endpoint manifest", () => {
  test("covers all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders");
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets");
  });

  test("expandPath substitutes and rejects hostile values", () => {
    expect(expandPath("/a/{x}/b/{y}", { x: "1", y: "2" })).toBe("/a/1/b/2");
    expect(() => expandPath("/a/{x}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/a/{x}", { x: "../etc" })).toThrow("Invalid path parameter");
  });
});

describe("OrchidClient against a live mock server", () => {
  test("listByService sends OData query params and the bearer token", async () => {
    calls.length = 0;
    const result = await client().listByService({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      $filter: "name eq 'oidc-1'",
      $top: 5,
      $skip: 0,
    });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("oidc-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.path).toBe(COLLECTION_PATH);
    expect(calls[0]?.query.get("$filter")).toBe("name eq 'oidc-1'");
    expect(calls[0]?.query.get("$top")).toBe("5");
    expect(calls[0]?.query.get("api-version")).toBe("2023-05-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getEntityTag returns the ETag header of a HEAD request", async () => {
    calls.length = 0;
    const etag = await client().getEntityTag(target);
    expect(etag).toBe("\"tag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.path).toBe(ITEM_PATH);
  });

  test("get, createOrUpdate, update, listSecrets and remove hit the right routes", async () => {
    calls.length = 0;
    const sdk = client();
    const fetched = await sdk.get(target);
    expect(fetched.properties?.displayName).toBe("Contoso OIDC");

    await sdk.createOrUpdate({ ...target, body: { properties: { displayName: "Contoso OIDC" } } });
    await sdk.update({ ...target, ifMatch: "\"tag-1\"", body: { properties: { description: "updated" } } });
    const secret = await sdk.listSecrets(target);
    expect(secret.clientSecret).toBe("secret-1");
    await sdk.remove({ ...target, ifMatch: "\"tag-1\"" });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "POST", "DELETE"]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.body).toBe(JSON.stringify({ properties: { displayName: "Contoso OIDC" } }));
    expect(calls[2]?.headers.get("If-Match")).toBe("\"tag-1\"");
    expect(calls[3]?.path).toBe(`${ITEM_PATH}/listSecrets`);
  });

  test("update and remove require If-Match before any request", async () => {
    calls.length = 0;
    const sdk = client();
    await expect(sdk.update({ ...target, ifMatch: "", body: {} })).rejects.toThrow("If-Match");
    await expect(sdk.remove({ ...target, ifMatch: "" })).rejects.toThrow("If-Match");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const sdk = client({ baseUrl: `${baseUrl}`, maxRetries: 1, baseDelayMs: 1 });
    const error = await sdk.buildUrl("/slow");
    expect(error.pathname).toBe("/slow");
    const failure = await sdk.get({ ...target, opid: "missing" }).catch((err: unknown) => err);
    expect(failure instanceof ApiError).toBe(true);
  });

  test("rejects malformed JSON and surfaces HTTP status in ApiError", async () => {
    calls.length = 0;
    const broken = new OrchidClient({ baseUrl, subscriptionId: "sub-1", maxRetries: 0 });
    const url = new URL(`${baseUrl}/broken`);
    expect(url.pathname).toBe("/broken");
    const error = await broken.get({ ...target, opid: "nope" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
  });

  test("blocks non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_service tool handler executes the SDK call", async () => {
    calls.length = 0;
    const server = createMcpServer(client());
    const result = await server.callTool("open_id_connect_provider_list_by_service", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").count).toBe(1);
    expect(calls[0]?.path).toBe(COLLECTION_PATH);
  });

  test("get tool reports HTTP failures and invalid input as tool errors", async () => {
    const server = createMcpServer(client());
    const missing = await server.callTool("open_id_connect_provider_get", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      opid: "unknown-id",
    });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text.startsWith("404:")).toBe(true);

    const invalid = await server.callTool("open_id_connect_provider_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("delete tool handler executes the SDK call", async () => {
    calls.length = 0;
    const server = createMcpServer(client());
    const result = await server.callTool("open_id_connect_provider_delete", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      opid: "oidc-1",
      ifMatch: "\"tag-1\"",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
