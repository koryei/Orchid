import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface CapturedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly headers: Record<string, string>;
  readonly body: string;
}

const captured: CapturedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let client: OrchidClient;
let failNextAttempts = 0;

const params = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const restrictionParams = { ...params, policyRestrictionId: "restriction-1" };
const restrictionPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyRestrictions";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request: Request): Response {
      const url = new URL(request.url);
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      captured.push({
        method: request.method,
        path: url.pathname,
        query,
        headers,
        body: "",
      });

      if (failNextAttempts > 0) {
        failNextAttempts -= 1;
        return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }

      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-123"' } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (request.method === "GET" && url.pathname === restrictionPath) {
        return Response.json({
          value: [{ id: "/restriction-1", name: "restriction-1", properties: { scope: "api" } }],
          count: 1,
        });
      }
      if (request.method === "GET") {
        return Response.json({
          id: "/restriction-1",
          name: "restriction-1",
          properties: { scope: "api", restrictionRequiresApiApproval: true },
        });
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return Response.json({
          id: "/restriction-1",
          name: "restriction-1",
          properties: { scope: "api", restrictionRequiresApiApproval: true },
        });
      }
      return new Response("unhandled", { status: 500 });
    },
  });
  client = new OrchidClient({
    baseUrl: server.url.origin,
    accessToken: "test-token",
    baseDelayMs: 1,
    maxRetries: 2,
  });
});

afterAll(() => {
  server.stop(true);
});

describe("SDK client", () => {
  test("policyRestrictionListByService sends GET with api-version and bearer token", async () => {
    const result = await client.policyRestrictionListByService(params);
    const request = captured[captured.length - 1];
    expect(request?.method).toBe("GET");
    expect(request?.path).toBe(restrictionPath);
    expect(request?.query["api-version"]).toBe("2023-05-01-preview");
    expect(request?.headers["authorization"]).toBe("Bearer test-token");
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("restriction-1");
  });

  test("policyRestrictionGetEntityTag returns the ETag header", async () => {
    const headers = await client.policyRestrictionGetEntityTag(restrictionParams);
    const request = captured[captured.length - 1];
    expect(request?.method).toBe("HEAD");
    expect(request?.path).toBe(`${restrictionPath}/restriction-1`);
    expect(headers.get("ETag")).toBe('"etag-123"');
  });

  test("policyRestrictionGet returns the contract details", async () => {
    const contract = await client.policyRestrictionGet(restrictionParams);
    expect(contract.properties?.restrictionRequiresApiApproval).toBe(true);
  });

  test("policyRestrictionCreateOrUpdate sends PUT with JSON body and If-Match", async () => {
    const contract = await client.policyRestrictionCreateOrUpdate(
      restrictionParams,
      { properties: { scope: "api" } },
      '"etag-123"'
    );
    const request = captured[captured.length - 1];
    expect(request?.method).toBe("PUT");
    expect(request?.headers["if-match"]).toBe('"etag-123"');
    expect(request?.headers["content-type"]).toBe("application/json");
    expect(contract.name).toBe("restriction-1");
  });

  test("policyRestrictionUpdate sends PATCH with If-Match", async () => {
    await client.policyRestrictionUpdate(restrictionParams, { properties: { scope: "api" } }, '"etag-123"');
    const request = captured[captured.length - 1];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers["if-match"]).toBe('"etag-123"');
  });

  test("policyRestrictionDelete sends DELETE with If-Match", async () => {
    await client.policyRestrictionDelete(restrictionParams, "*");
    const request = captured[captured.length - 1];
    expect(request?.method).toBe("DELETE");
    expect(request?.headers["if-match"]).toBe("*");
  });

  test("retries a 429 response and then succeeds", async () => {
    failNextAttempts = 1;
    const contract = await client.policyRestrictionGet(restrictionParams);
    expect(contract.name).toBe("restriction-1");
    failNextAttempts = 0;
  });

  test("throws ApiError for a non-retryable failure and rejects unsafe path parameters", async () => {
    const failing = new OrchidClient({
      baseUrl: server.url.origin,
      maxRetries: 0,
      fetch: async () =>
        new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });
    await expect(failing.policyRestrictionGet(restrictionParams)).rejects.toBeInstanceOf(ApiError);
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })
    ).toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("handler executes the SDK call for policy_restriction_get", async () => {
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("policy_restriction_get", restrictionParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("restriction-1");
  });

  test("handler rejects invalid input with a validation error result", async () => {
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("policy_restriction_get", { subscriptionId: "sub-1" });
    expect(result.isError).toBe(true);
  });
});
