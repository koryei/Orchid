import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  headers: Headers;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "PUT" ? await request.text() : "";
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });
      const collection = url.pathname.endsWith("/policies");
      if (request.headers.has("x-fail") && request.headers.get("x-fail") === "401") {
        return Response.json({ error: { code: "Unauthorized" } }, { status: 401 });
      }
      if (request.headers.get("x-fail") === "503") {
        return Response.json({ error: { code: "Unavailable" } }, { status: 503 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "PUT") {
        return Response.json(JSON.parse(body) as unknown, { status: 200 });
      }
      if (collection) {
        return Response.json({
          value: [{ properties: { value: "<policies/>", format: "xml" } }],
          count: 1,
        });
      }
      return Response.json({ properties: { value: "<policies/>", format: "xml" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(options: Partial<Parameters<typeof createClient>[0]> = {}): OrchidClient {
  recorded.length = 0;
  return createClient({ baseUrl, accessToken: "test-token", maxRetries: 0, ...options });
}

const scope = { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(5);
    expect(new Set(keys).size).toBe(5);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient over a local mock server", () => {
  test("listPolicies hits the collection path with api-version", async () => {
    const result = await client().listPolicies({ ...scope, top: 5, filter: "name eq 'policy'" });
    expect(result.count).toBe(1);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/policies"
    );
    const search = new URLSearchParams(recorded[0]?.search);
    expect(search.get("api-version")).toBe("2023-05-01-preview");
    expect(search.get("$top")).toBe("5");
    expect(search.get("$filter")).toBe("name eq 'policy'");
    expect(recorded[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getPolicyEntityTag reads the ETag header", async () => {
    const result = await client().getPolicyEntityTag({ ...scope, policyId: "policy" });
    expect(result.etag).toBe("\"etag-1\"");
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.path.endsWith("/policies/policy")).toBe(true);
  });

  test("getPolicy forwards the export format", async () => {
    const result = await client().getPolicy({ ...scope, policyId: "policy", format: "rawxml" });
    expect(result.properties?.format).toBe("xml");
    const search = new URLSearchParams(recorded[0]?.search);
    expect(search.get("format")).toBe("rawxml");
  });

  test("createOrUpdatePolicy sends JSON and an If-Match header", async () => {
    const body = { properties: { value: "<policies/>", format: "xml" } };
    const result = await client().createOrUpdatePolicy({
      ...scope,
      policyId: "policy",
      body,
      ifMatch: "*",
    });
    expect(result).toEqual(body);
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual(body);
  });

  test("deletePolicy resolves on 204 and sends the required If-Match", async () => {
    await client().deletePolicy({ ...scope, policyId: "policy", ifMatch: "\"etag-1\"" });
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
  });

  test("surfaces ApiError with status and body for 4xx", async () => {
    const error = await client({ headers: { "x-fail": "401" } })
      .listPolicies(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ error: { code: "Unauthorized" } });
    }
  });

  test("retries 503 responses before failing", async () => {
    const error = await client({ headers: { "x-fail": "503" }, maxRetries: 1, baseDelayMs: 1 })
      .listPolicies(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(recorded).toHaveLength(2);
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const api = client();
    expect(() => api.listPolicies({ ...scope, subscriptionId: "" })).toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/policies")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_get handler executes the SDK call", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "policy_get");
    if (!tool) {
      throw new Error("policy_get tool missing");
    }
    const result = await tool.handler({ ...scope, policyId: "policy" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      properties: { value: "<policies/>", format: "xml" },
    });
    expect(recorded).toHaveLength(1);
  });

  test("policy_create_or_update validates input and surfaces HTTP failures", async () => {
    const server0 = createMcpServer(client({ headers: { "x-fail": "401" } }));
    const invalid = await server0.callTool("policy_create_or_update", { ...scope, policyId: "policy" });
    expect(invalid.isError).toBe(true);
    const failure = await server0.callTool("policy_create_or_update", {
      ...scope,
      policyId: "policy",
      body: { properties: { value: "<policies/>" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("policy_delete returns a deletion receipt and unknown tools error", async () => {
    const server0 = createMcpServer(client());
    const deleted = await server0.callTool("policy_delete", {
      ...scope,
      policyId: "policy",
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    const unknown = await server0.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server0.listTools()).toHaveLength(5);
  });
});
