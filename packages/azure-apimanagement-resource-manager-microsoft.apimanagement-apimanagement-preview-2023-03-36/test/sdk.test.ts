import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  authorization: string | null;
  ifMatch: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const providerBody = {
  properties: {
    displayName: "contoso-oidc",
    metadataEndpoint: "https://login.example.test/.well-known/openid-configuration",
  },
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        authorization: request.headers.get("Authorization"),
        ifMatch: request.headers.get("If-Match"),
        body,
      });

      if (url.pathname.endsWith("/listSecrets")) {
        return Response.json({ clientSecret: "s3cret" });
      }
      if (url.pathname.endsWith("/openidConnectProviders")) {
        return Response.json({ value: [providerBody], count: 1 });
      }
      if (request.headers.get("If-Match") === "stale") {
        return Response.json({ error: { code: "PreconditionFailed" } }, { status: 412 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json(providerBody, { status: request.method === "PUT" ? 201 : 200 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  recorded.length = 0;
  return new OrchidClient({ baseUrl, accessToken: "token-1", maxRetries: 0, ...overrides });
}

const ids = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", opid: "oidc-1" };
const serviceIds = { subscriptionId: ids.subscriptionId, resourceGroupName: ids.resourceGroupName, serviceName: ids.serviceName };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByService sends OData query options and auth header", async () => {
    const api = client();
    const result = await api.listByService({ ...ids, filter: "name eq 'oidc-1'", top: 5, skip: 2 });
    expect(result.count).toBe(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toContain(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/openidConnectProviders"
    );
    expect(call?.search.get("api-version")).toBe("2023-03-01-preview");
    expect(call?.search.get("$filter")).toBe("name eq 'oidc-1'");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.authorization).toBe("Bearer token-1");
  });

  test("get returns the provider contract", async () => {
    const api = client();
    const provider = await api.get(ids);
    expect(provider.properties?.displayName).toBe("contoso-oidc");
    expect(recorded[0]?.pathname.endsWith("/openidConnectProviders/oidc-1")).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
  });

  test("getEntityTag reads the ETag header from a HEAD response", async () => {
    const api = client();
    const etag = await api.getEntityTag(ids);
    expect(etag).toBe('"etag-1"');
    expect(recorded[0]?.method).toBe("HEAD");
  });

  test("createOrUpdate sends a JSON body and returns the created provider", async () => {
    const api = client();
    const created = await api.createOrUpdate(ids, providerBody);
    expect(created.properties?.displayName).toBe("contoso-oidc");
    expect(recorded[0]?.method).toBe("PUT");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual(providerBody);
  });

  test("update forwards If-Match and delete resolves on 204", async () => {
    const api = client();
    await api.update(ids, providerBody, { ifMatch: '"etag-1"' });
    expect(recorded[0]?.method).toBe("PATCH");
    expect(recorded[0]?.ifMatch).toBe('"etag-1"');
    await api.delete(ids, { ifMatch: '"etag-1"' });
    expect(recorded[1]?.method).toBe("DELETE");
  });

  test("listSecrets posts to the listSecrets path", async () => {
    const api = client();
    const secret = await api.listSecrets(ids);
    expect(secret.clientSecret).toBe("s3cret");
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.pathname.endsWith("/oidc-1/listSecrets")).toBe(true);
  });

  test("surfaces non-retryable HTTP errors as ApiError", async () => {
    const api = client();
    const error = await api.update(ids, providerBody, { ifMatch: "stale" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(412);
    }
  });

  test("retries 503 responses before failing", async () => {
    let calls = 0;
    const api = createClient({
      baseUrl,
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: async () => {
        calls += 1;
        return calls < 2 ? new Response("down", { status: 503 }) : Response.json(providerBody);
      },
    });
    await expect(api.get(ids)).resolves.toEqual(providerBody);
    expect(calls).toBe(2);
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const api = new OrchidClient({ baseUrl });
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => api.buildUrl("/x")).not.toThrow();
    const broken = { subscriptionId: "", resourceGroupName: "rg-1", serviceName: "svc-1", opid: "oidc-1" };
    expect(() => api.get(broken)).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "openid_connect_provider_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(serviceIds);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").count).toBe(1);
  });

  test("get tool handler validates input and reports HTTP failures", async () => {
    const server2 = createMcpServer(client());
    const invalid = await server2.callTool("openid_connect_provider_delete", ids);
    expect(invalid.isError).toBe(true);
    const failure = await server2.callTool("openid_connect_provider_update", {
      ...ids,
      body: providerBody,
      ifMatch: "stale",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("listSecrets handler returns the client secret and unknown tools error", async () => {
    const server2 = createMcpServer(client());
    const secret = await server2.callTool("openid_connect_provider_list_secrets", ids);
    expect(secret.isError).toBeUndefined();
    expect(JSON.parse(secret.content[0]?.text ?? "{}").clientSecret).toBe("s3cret");
    const unknownTool = await server2.callTool("does_not_exist", {});
    expect(unknownTool.isError).toBe(true);
    expect(server2.listTools()).toHaveLength(7);
  });
});
