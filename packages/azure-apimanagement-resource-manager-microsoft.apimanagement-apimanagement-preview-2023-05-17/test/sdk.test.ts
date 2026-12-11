import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const DOC = { id: "doc1", name: "doc1", properties: { title: "Intro", content: "# hello" } };

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({ method: request.method, path: url.pathname, query: url.searchParams, headers: request.headers, body });
      if (url.pathname.endsWith("/documentations") && request.method === "GET") {
        return Response.json({ value: [DOC], count: 1, nextLink: "next" });
      }
      if (url.pathname.endsWith("/documentations/broken")) {
        return Response.json({ error: { code: "NotFound", message: "missing doc" } }, { status: 404 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { etag: "\"abc\"" } });
      }
      if (request.method === "GET") {
        return Response.json(DOC, { headers: { etag: "\"abc\"" } });
      }
      if (request.method === "PUT") {
        return Response.json(DOC, { status: 201, headers: { etag: "\"def\"" } });
      }
      if (request.method === "PATCH") {
        return Response.json(DOC, { headers: { etag: "\"ghi\"" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response("method not allowed", { status: 405 });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, subscriptionId: "sub-1", token: "token-1", timeoutMs: 5000 });
}

const scope = { resourceGroupName: "rg", serviceName: "svc", documentationId: "doc1" };

describe("SDK", () => {
  test("exposes the full endpoint manifest", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    expect(SDK_ENDPOINTS.map((e) => e.method).sort()).toEqual(["DELETE", "GET", "GET", "HEAD", "PATCH", "PUT"]);
  });

  test("lists documentations with OData query parameters", async () => {
    recorded.length = 0;
    const res = await client().listDocumentations({ ...scope, filter: "name eq 'doc1'", top: 5, skip: 2 });
    expect(res.status).toBe(200);
    expect(res.data?.value?.[0]?.name).toBe("doc1");
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toContain("/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/documentations");
    expect(call?.query.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.query.get("$filter")).toBe("name eq 'doc1'");
    expect(call?.query.get("$top")).toBe("5");
    expect(call?.query.get("$skip")).toBe("2");
    expect(call?.headers.get("authorization")).toBe("Bearer token-1");
  });

  test("reads the entity tag of a documentation", async () => {
    const res = await client().getDocumentationEntityTag(scope);
    expect(res.status).toBe(200);
    expect(res.etag).toBe("\"abc\"");
  });

  test("gets a documentation by id", async () => {
    const res = await client().getDocumentation(scope);
    expect(res.data?.properties?.title).toBe("Intro");
    expect(res.etag).toBe("\"abc\"");
  });

  test("creates a documentation with an if-match header", async () => {
    recorded.length = 0;
    const res = await client().createOrUpdateDocumentation(scope, { properties: { title: "Intro" } }, "\"old\"");
    expect(res.status).toBe(201);
    expect(res.etag).toBe("\"def\"");
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("if-match")).toBe("\"old\"");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ properties: { title: "Intro" } });
  });

  test("updates and deletes a documentation", async () => {
    const patched = await client().updateDocumentation(scope, { properties: { content: "x" } }, "\"def\"");
    expect(patched.etag).toBe("\"ghi\"");
    const deleted = await client().deleteDocumentation(scope, "\"ghi\"");
    expect(deleted.status).toBe(204);
  });

  test("surfaces service errors as ApiError", async () => {
    const failed = client().getDocumentation({ ...scope, documentationId: "broken" });
    await expect(failed).rejects.toBeInstanceOf(ApiError);
    const error = await failed.catch((err: unknown) => err);
    expect(error instanceof ApiError ? error.code : "").toBe("NotFound");
  });

  test("requires a subscription id", () => {
    const bare = new OrchidClient({ baseUrl });
    expect(() => bare.getDocumentation(scope)).toThrow("subscriptionId is required");
  });
});

describe("MCP server", () => {
  test("exposes a tool for every endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("calls the list tool through the SDK", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("documentation_list_by_service", {
      resourceGroupName: "rg",
      serviceName: "svc",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("doc1");
  });

  test("calls the get tool and reports unknown tools", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("documentation_get", scope);
    expect(result.content[0]?.text).toContain("Intro");
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });

  test("rejects invalid tool input and reports handler errors", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("documentation_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failing = await mcp.callTool("documentation_get", { ...scope, documentationId: "broken" });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text).toContain("404");
  });

  test("runs create, update and delete tools end to end", async () => {
    const mcp = createMcpServer(client());
    const created = await mcp.callTool("documentation_create_or_update", { ...scope, body: { properties: { title: "T" } } });
    expect(created.isError).toBeUndefined();
    const updated = await mcp.callTool("documentation_update", { ...scope, body: { properties: { title: "U" } }, ifMatch: "\"def\"" });
    expect(updated.isError).toBeUndefined();
    const removed = await mcp.callTool("documentation_delete", { ...scope, ifMatch: "\"ghi\"" });
    expect(removed.content[0]?.text).toBe("deleted status 204");
    const tag = await mcp.callTool("documentation_get_entity_tag", scope);
    expect(tag.content[0]?.text).toBe("\"abc\"");
  });
});
