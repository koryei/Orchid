import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, OrchidMcpServer, schemaFor } from "../src/mcp";

interface Seen {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string;
}

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresLeft = 1;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("Authorization") ?? "",
      });
      if (url.pathname === "/retry") {
        if (failuresLeft > 0) {
          failuresLeft -= 1;
          return new Response("busy", {
            status: 429,
            headers: { "Retry-After": "0" },
          });
        }
        return Response.json({ ok: true });
      }
      if (url.pathname === "/empty") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/bad-json") {
        return new Response("{oops", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.pathname === "/missing") {
        return Response.json({ error: { code: "NotFound" } }, { status: 404 });
      }
      return Response.json({ ok: true, path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("sdk", () => {
  test("SDK_ENDPOINTS covers the whole OpenAPI document", () => {
    expect(SDK_ENDPOINTS.length).toBe(52);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(52);
    expect(keys.has("HEAD /{resourceId}")).toBe(true);
    expect(keys.has("POST /providers/Microsoft.Resources/calculateTemplateHash")).toBe(true);
  });

  test("call fills path parameters and sends the api-version query", async () => {
    const client = new OrchidClient({ baseUrl, token: "secret-token" });
    const result = await client.call("ResourceGroups_Get", {
      path: { subscriptionId: "sub-1", resourceGroupName: "rg one" },
    });
    expect(result).toEqual({ ok: true, path: "/subscriptions/sub-1/resourcegroups/rg%20one", method: "GET" });
    const last = seen[seen.length - 1];
    expect(last?.query).toContain("api-version=2018-05-01");
    expect(last?.authorization).toBe("Bearer secret-token");
  });

  test("call rejects an unknown operationId and a missing path parameter", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(client.call("Nope_Missing")).rejects.toThrow("Unknown operationId");
    await expect(client.call("ResourceGroups_Get", { path: { subscriptionId: "s" } })).rejects.toThrow(
      "Missing path parameter"
    );
  });

  test("PUT sends the JSON body and query overrides", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.call("ResourceGroups_CreateOrUpdate", {
      path: { subscriptionId: "s", resourceGroupName: "rg" },
      query: { "api-version": "2020-01-01" },
      body: { location: "eastus" },
    });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.body).toBe(JSON.stringify({ location: "eastus" }));
    expect(last?.query).toContain("api-version=2020-01-01");
  });

  test("retries 429 responses using Retry-After", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1 });
    const result = await client.callEndpoint("GET", "/retry");
    expect(result).toEqual({ ok: true });
  });

  test("throws ApiError for HTTP failures and malformed JSON", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.callEndpoint("GET", "/missing")).rejects.toThrow("HTTP 404");
    await expect(client.callEndpoint("GET", "/bad-json")).rejects.toThrow("Malformed JSON");
    await expect(client.callEndpoint("GET", "/empty")).resolves.toBeUndefined();
  });

  test("buildUrl rejects a non-http origin and encodes path segments", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.com" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl });
    expect(client.buildUrl("/x", {}, { q: "1" }).search).toBe("?q=1");
    expect(client.buildUrl("/{resourceId}", { resourceId: "/subscriptions/a" }).pathname).toBe(
      "/%2Fsubscriptions%2Fa"
    );
  });
});

describe("mcp", () => {
  test("MCP_TOOLS mirrors every SDK endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdk = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdk.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("generated Zod schemas are strict about path parameters", () => {
    const schema = schemaFor("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}");
    expect(schema.safeParse({ subscriptionId: "s", resourceGroupName: "rg" }).success).toBe(true);
    expect(schema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(schema.safeParse({ subscriptionId: "", resourceGroupName: "rg" }).success).toBe(false);
    expect(schema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", extra: 1 }).success).toBe(false);
  });

  test("handlers execute against the API and validate input", async () => {
    const serverSide = new OrchidMcpServer({ baseUrl });
    const result = await serverSide.callTool({
      name: "Tags_List",
      arguments: { subscriptionId: "sub-9" },
    });
    expect(result).toEqual({ ok: true, path: "/subscriptions/sub-9/tagNames", method: "GET" });
    const last = seen[seen.length - 1];
    expect(last?.query).toContain("api-version=2018-05-01");
    await expect(serverSide.callTool({ name: "Tags_List", arguments: {} })).rejects.toThrow(
      "Invalid input for Tags_List"
    );
    await expect(serverSide.callTool({ name: "Nope" })).rejects.toThrow("Unknown tool");
    expect(serverSide.listTools().length).toBe(MCP_TOOLS.length);
  });
});
