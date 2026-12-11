import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, SDK_ENDPOINTS } from "../src/client.js";
import { createMcpServer, MCP_TOOLS } from "../src/mcp.js";

interface Captured {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key] = value;
      });
      captured.push({ method: request.method, url: request.url, headers, body });

      if (url.pathname.endsWith("/confirmConsentCode")) {
        return new Response(null, { status: 200 });
      }
      if (url.pathname.endsWith("/getLoginLinks")) {
        return Response.json({ loginLink: "https://login.example/abc" });
      }
      if (url.pathname.endsWith("/authorizationProviders")) {
        return Response.json({ value: [{ name: "provider-a" }], nextLink: null });
      }
      if (url.pathname.endsWith("/authorizations")) {
        return Response.json({ value: [{ name: "auth-a" }], count: 1 });
      }
      if (url.pathname.endsWith("/accessPolicies")) {
        return Response.json({ value: [{ name: "policy-a" }] });
      }
      if (url.pathname.includes("/fail")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "PUT") {
        return Response.json(JSON.parse(body || "{}"), { status: 201 });
      }
      return Response.json({ name: "resource", id: url.pathname });
    },
  });
  baseUrl = `http://${server.hostname}:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const client = () => createClient({ baseUrl, subscriptionId: "sub-1", token: "test-token" });

const providerPath = {
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  authorizationProviderId: "provider-1",
};

const authorizationPath = { ...providerPath, authorizationId: "auth-1" };

const policyPath = { ...authorizationPath, authorizationAccessPolicyId: "policy-1" };

describe("SDK_ENDPOINTS", () => {
  test("covers every method and path of the specification", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/getLoginLinks",
    );
  });
});

describe("ApiManagementClient", () => {
  test("lists authorization providers with api-version, auth and query encoding", async () => {
    captured.length = 0;
    const response = await client().authorizationProviders.listByService(providerPath, {
      filter: "name eq 'a'",
      top: 5,
    });
    expect(response.status).toBe(200);
    expect(response.data?.value?.[0]?.name).toBe("provider-a");
    const call = captured[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers["authorization"]).toBe("Bearer test-token");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub-1/resourceGroups/rg-1/");
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("creates an authorization provider with a JSON body", async () => {
    captured.length = 0;
    const result = await client().authorizationProviders.createOrUpdate(
      providerPath,
      { properties: { oauth2: { grantTypes: ["authorizationCode"] } } },
      { headers: { "If-Match": "*" } },
    );
    expect(result.status).toBe(201);
    const call = captured[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(call?.headers["if-match"]).toBe("*");
    const parsed = JSON.parse(call?.body ?? "{}") as { properties: { oauth2: { grantTypes: string[] } } };
    expect(parsed.properties.oauth2.grantTypes[0]).toBe("authorizationCode");
  });

  test("gets login links via POST and handles empty 200 bodies", async () => {
    captured.length = 0;
    const links = await client().authorizations.postLoginLinks(authorizationPath, {
      postLoginRedirectUrl: "https://redirect.example/done",
    });
    expect(links.data?.loginLink).toBe("https://login.example/abc");
    const empty = await client().authorizations.confirmConsentCode(authorizationPath, { consentCode: "654321" });
    expect(empty.status).toBe(200);
    expect(empty.data).toBeUndefined();
    expect(captured[1]?.method).toBe("POST");
  });

  test("deletes access policies and surfaces 204 without a body", async () => {
    const response = await client().accessPolicies.delete(policyPath, { headers: { "If-Match": "etag-1" } });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("throws OrchidApiError for non-2xx responses", async () => {
    const failing = createClient({ baseUrl: `${baseUrl}/fail`, subscriptionId: "sub-1" });
    let caught: unknown;
    try {
      await failing.authorizationProviders.get(providerPath);
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect((caught as { status: number }).status).toBe(404);
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one Zod-validated tool per SDK endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("runs list tools against the mock server and rejects invalid input", async () => {
    captured.length = 0;
    const mcp = createMcpServer({ baseUrl, subscriptionId: "sub-1" });
    const listResult = (await mcp.callTool("authorization_listByAuthorizationProvider", {
      path: providerPath,
      query: { top: 2 },
    })) as { data?: { value?: { name?: string }[] } };
    expect(listResult.data?.value?.[0]?.name).toBe("auth-a");
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toContain("/authorizations");
    expect(url.searchParams.get("$top")).toBe("2");

    let rejected = false;
    try {
      await mcp.callTool("authorizationAccessPolicy_get", { path: { resourceGroupName: "rg-1" } });
    } catch {
      rejected = true;
    }
    expect(rejected).toBe(true);
  });

  test("runs mutation tools through the MCP handlers", async () => {
    captured.length = 0;
    const mcp = createMcpServer({ baseUrl, subscriptionId: "sub-1" });
    const created = (await mcp.callTool("authorizationAccessPolicy_createOrUpdate", {
      path: policyPath,
      body: { properties: { roleDefinitionId: "reader" } },
      options: { ifMatch: "etag-2" },
    })) as { status: number };
    expect(created.status).toBe(201);
    await mcp.callTool("authorizationProvider_delete", {
      path: providerPath,
      options: { ifMatch: "etag-3" },
    });
    expect(captured[0]?.method).toBe("PUT");
    expect(captured[1]?.method).toBe("DELETE");
    expect(captured[1]?.headers["if-match"]).toBe("etag-3");
  });
});
