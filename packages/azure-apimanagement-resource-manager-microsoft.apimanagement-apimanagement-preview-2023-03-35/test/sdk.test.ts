import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { z } from "zod";
import { ApiManagementError, SDK_ENDPOINTS, TenantAccessClient, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  ifMatch: string | null;
  body: string;
}

const calls: RecordedCall[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const servicePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/tenant";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "HEAD" ? "" : await req.text();
      calls.push({
        method: req.method,
        path: url.pathname,
        search: url.search,
        authorization: req.headers.get("Authorization"),
        ifMatch: req.headers.get("If-Match"),
        body,
      });
      if (req.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (url.pathname.endsWith("/tenant") && req.method === "GET") {
        return Response.json({ value: [{ id: "access", properties: { enabled: true } }], count: 1 });
      }
      if (url.pathname.endsWith("/listSecrets")) {
        return Response.json({ properties: { primaryKey: "p", secondaryKey: "s" } });
      }
      if (url.pathname.endsWith("/syncState")) {
        return Response.json({ properties: { branch: "main", isSynced: true } });
      }
      if (url.pathname.endsWith("/deploy") || url.pathname.endsWith("/save") || url.pathname.endsWith("/validate")) {
        return Response.json({ id: "op-1", status: "Succeeded" });
      }
      if (url.pathname.includes("/regenerate")) {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { code: "NotFound", message: "missing" } }, { status: 404 });
      }
      if (req.method === "PUT" || req.method === "PATCH") {
        const parsed = JSON.parse(body) as { properties?: Record<string, unknown> };
        return Response.json({ id: "access", properties: parsed.properties ?? {} });
      }
      return Response.json({ id: "access" });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): TenantAccessClient {
  return new TenantAccessClient({ baseUrl, token: "test-token", maxRetries: 0, timeoutMs: 5000 });
}

const resource = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };

describe("TenantAccessClient", () => {
  test("listTenantAccess sends an authenticated GET with api-version", async () => {
    calls.length = 0;
    const client = makeClient();
    const result = await client.listTenantAccess(resource, undefined);
    expect(result.count).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.path).toBe(servicePath);
    expect(calls[0]?.search).toBe("?api-version=2023-03-01-preview");
    expect(calls[0]?.authorization).toBe("Bearer test-token");
  });

  test("createTenantAccess sends the body and the If-Match header", async () => {
    calls.length = 0;
    const client = makeClient();
    const result = await client.createTenantAccess(
      resource,
      "access",
      { properties: { primaryKey: "p1", enabled: true } },
      "\"etag-1\""
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.path).toBe(`${servicePath}/access`);
    expect(calls[0]?.ifMatch).toBe("\"etag-1\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { primaryKey: "p1", enabled: true } });
    expect(result.properties?.primaryKey).toBe("p1");
  });

  test("getTenantAccessEntityTag returns the ETag header", async () => {
    calls.length = 0;
    const client = makeClient();
    const headers = await client.getTenantAccessEntityTag(resource, "gitAccess");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.path).toBe(`${servicePath}/gitAccess`);
    expect(headers.get("ETag")).toBe("\"etag-1\"");
  });

  test("regenerate keys resolve to undefined on 204 responses", async () => {
    calls.length = 0;
    const client = makeClient();
    await expect(client.regeneratePrimaryKey(resource, "access")).resolves.toBeUndefined();
    await expect(client.regenerateGitSecondaryKey(resource, "gitAccess")).resolves.toBeUndefined();
    expect(calls[0]?.path).toBe(`${servicePath}/access/regeneratePrimaryKey`);
    expect(calls[1]?.path).toBe(`${servicePath}/gitAccess/git/regenerateSecondaryKey`);
  });

  test("listTenantAccessSecrets returns the parsed secret payload", async () => {
    calls.length = 0;
    const client = makeClient();
    const secrets = await client.listTenantAccessSecrets(resource, "access");
    expect(secrets.properties?.primaryKey).toBe("p");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.path).toBe(`${servicePath}/access/listSecrets`);
  });

  test("configuration calls hit deploy, save, validate and syncState", async () => {
    calls.length = 0;
    const client = makeClient();
    const deployed = await client.deployTenantConfiguration(resource, "configuration", { branch: "main", force: true });
    const saved = await client.saveTenantConfiguration(resource, "configuration", { branch: "main" });
    const validated = await client.validateTenantConfiguration(resource, "configuration", { branch: "main" });
    const state = await client.getTenantConfigurationSyncState(resource, "configuration");
    expect(deployed.status).toBe("Succeeded");
    expect(saved.id).toBe("op-1");
    expect(validated.id).toBe("op-1");
    expect(state.properties?.isSynced).toBe(true);
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      `POST ${servicePath}/configuration/deploy`,
      `POST ${servicePath}/configuration/save`,
      `POST ${servicePath}/configuration/validate`,
      `GET ${servicePath}/configuration/syncState`,
    ]);
  });

  test("surfaces an ApiManagementError carrying status and body", async () => {
    const client = makeClient();
    const error = await client.getTenantAccess(resource, "missing").catch((err: unknown) => err);
    expect(error instanceof ApiManagementError).toBe(true);
    const apiError = error as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("NotFound");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query values", () => {
    const url = buildUrl(
      baseUrl,
      "/subscriptions/{subscriptionId}/tenant",
      { subscriptionId: "sub 1" },
      { "api-version": "2023-03-01-preview" }
    );
    expect(url).toBe(`${baseUrl}/subscriptions/sub%201/tenant?api-version=2023-03-01-preview`);
  });

  test("rejects path traversal and non-http protocols", () => {
    expect(() => buildUrl(baseUrl, "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/tenant")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with a schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("list_tenant_access handler reaches the SDK client", async () => {
    calls.length = 0;
    const client = makeClient();
    const result = await callMcpTool(
      "list_tenant_access",
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" },
      client
    );
    expect((result as { count: number }).count).toBe(1);
    expect(calls[0]?.path).toBe(servicePath);
  });

  test("create_tenant_access handler validates and forwards input", async () => {
    calls.length = 0;
    const client = makeClient();
    const result = await callMcpTool(
      "create_tenant_access",
      {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        accessName: "access",
        ifMatch: "\"etag-1\"",
        body: { properties: { enabled: false } },
      },
      client
    );
    expect((result as { properties: { enabled: boolean } }).properties.enabled).toBe(false);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("rejects arguments violating the strict schema and unknown tools", async () => {
    const client = makeClient();
    const tool = MCP_TOOLS_BY_NAME.get("get_tenant_access");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", serviceName: "n" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        serviceName: "n",
        accessName: "access",
      }).success
    ).toBe(true);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("every MCP tool handler executes against the mock server", async () => {
    const client = makeClient();
    const candidates: Record<string, string | object> = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      accessName: "access",
      configurationName: "configuration",
      ifMatch: "\"etag-1\"",
      filter: "enabled eq true",
    };
    for (const tool of MCP_TOOLS) {
      const shape = tool.inputSchema instanceof z.ZodObject ? Object.keys(tool.inputSchema.shape) : [];
      const args: Record<string, string | object> = {};
      for (const key of shape) {
        if (key === "body") {
          if (tool.name === "create_tenant_access") {
            args[key] = { properties: { enabled: true, primaryKey: "p", secondaryKey: "s" } };
          } else if (tool.name === "update_tenant_access") {
            args[key] = { properties: { enabled: true } };
          } else {
            args[key] = { branch: "main", force: true };
          }
          continue;
        }
        const value = candidates[key];
        if (value !== undefined) {
          args[key] = value;
        }
      }
      expect(tool.inputSchema.safeParse(args).success).toBe(true);
      const result = await tool.handler(args, client);
      expect(result).toBeDefined();
    }
  });
});
