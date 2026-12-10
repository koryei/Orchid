import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiManagementServiceResource,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { z } from "zod";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "orchid-apim";

const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const SERVICE_RESOURCE: ApiManagementServiceResource = {
  location: "westus",
  sku: { name: "Developer", capacity: 1 },
  properties: { publisherEmail: "ops@orchid.test", publisherName: "Orchid" },
};

const BACKUP_BODY = {
  storageAccount: "orchidstore",
  accessKey: "access-key-value",
  containerName: "backups",
  backupName: "nightly",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service/`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/managedeployments`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/updatecertificate`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/updatehostname`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("get hits the service path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.get(SERVICE_PARAMS);
    expect(result).toEqual(SERVICE_RESOURCE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-07-07");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("list and listByResourceGroup target the collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SERVICE_RESOURCE] }));
    const client = createClient({ fetch });
    const all = await client.list({ subscriptionId: SUB_ID });
    expect(all.value).toHaveLength(1);
    const grouped = await client.listByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(grouped.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/service/`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/`
    );
  });

  test("createOrUpdate sends a JSON body and update uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate(SERVICE_PARAMS, SERVICE_RESOURCE);
    await client.update(SERVICE_PARAMS, { sku: { name: "Standard", capacity: 2 } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVICE_RESOURCE);
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ sku: { name: "Standard", capacity: 2 } });
  });

  test("backup, restore and manageDeployments post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch });
    await client.backup(SERVICE_PARAMS, BACKUP_BODY);
    await client.restore(SERVICE_PARAMS, BACKUP_BODY);
    await client.manageDeployments(SERVICE_PARAMS, { location: "westus", skuType: "Standard", skuUnitCount: 2 });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SERVICE_PATH}/backup`,
      `${SERVICE_PATH}/restore`,
      `${SERVICE_PATH}/managedeployments`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("checkNameAvailability posts the name payload to the provider path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "Valid" }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailability({ subscriptionId: SUB_ID }, { name: "orchid-apim" });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "orchid-apim" });
  });

  test("getSsoToken, uploadCertificate and updateHostname cover the remaining operations", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ redirect_uri: "https://portal.azure-api.net/sso" });
      if (call === 2) return json({ expiry: "2030-01-01T00:00:00Z", subject: "CN=orchid", thumbprint: "ABC" });
      return json(SERVICE_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const sso = await client.getSsoToken(SERVICE_PARAMS);
    expect(sso.redirect_uri).toContain("portal.azure-api.net");
    const cert = await client.uploadCertificate(SERVICE_PARAMS, {
      type: "Proxy",
      certificate: "YmFzZTY0",
      certificate_password: "pw",
    });
    expect(cert.thumbprint).toBe("ABC");
    await client.updateHostname(SERVICE_PARAMS, { delete: ["Portal"] });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SERVICE_PATH}/getssotoken`,
      `${SERVICE_PATH}/updatecertificate`,
      `${SERVICE_PATH}/updatehostname`,
    ]);
  });

  test("delete resolves undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete(SERVICE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICE_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(SERVICE_PARAMS)).resolves.toEqual(SERVICE_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.get({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`
    );
  });

  test("blocks path traversal and missing parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema).toBeInstanceOf(z.ZodType);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_management_services_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_services_get");
    if (!tool) {
      throw new Error("api_management_services_get tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE_RESOURCE));
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
  });

  test("create_or_update handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_services_create_or_update", {
      ...SERVICE_PARAMS,
      body: SERVICE_RESOURCE,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVICE_RESOURCE);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_management_services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: "-invalid-",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_services_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
