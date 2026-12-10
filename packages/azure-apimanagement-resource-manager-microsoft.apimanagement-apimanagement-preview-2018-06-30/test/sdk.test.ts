import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiManagementService,
  type FetchLike,
  type Json,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SUB_ID = "sub-0001";
const RG = "rg1";
const SERVICE_NAME = "apimService1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_LEVEL = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
const SERVICE_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RG, serviceName: SERVICE_NAME };

const SERVICE_RESOURCE: ApiManagementService = {
  id: SERVICE_LEVEL,
  name: SERVICE_NAME,
  type: "Microsoft.ApiManagement/service",
  location: "West US",
  sku: { name: "Developer", capacity: 1 },
  properties: { publisherEmail: "publisher@example.com", publisherName: "Publisher" },
};

const SERVICE_LIST = { value: [SERVICE_RESOURCE], nextLink: "https://management.azure.com/next" };
const SKU_LIST = { value: [{ resourceType: "service", sku: { name: "Developer" } }] };
const OPERATIONS = { value: [{ name: "Microsoft.ApiManagement/service/read", origin: "user" }] };
const SSO_TOKEN = { redirectUri: "https://portal.example.com/sso" };
const CERTIFICATE = { expiry: "2030-01-01T00:00:00Z", thumbprint: "ABC", subject: "CN=example" };
const NAME_AVAILABILITY = { nameAvailable: true, reason: "Valid" as const };

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /providers/Microsoft.ApiManagement/operations",
  `GET ${SERVICE_TEMPLATE}/skus`,
  `POST ${SERVICE_TEMPLATE}/restore`,
  `POST ${SERVICE_TEMPLATE}/backup`,
  `PUT ${SERVICE_TEMPLATE}`,
  `PATCH ${SERVICE_TEMPLATE}`,
  `GET ${SERVICE_TEMPLATE}`,
  `DELETE ${SERVICE_TEMPLATE}`,
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
  `POST ${SERVICE_TEMPLATE}/getssotoken`,
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
  `POST ${SERVICE_TEMPLATE}/applynetworkconfigurationupdates`,
  `POST ${SERVICE_TEMPLATE}/updatecertificate`,
  `POST ${SERVICE_TEMPLATE}/updatehostname`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS.length);
    expect([...keys].sort()).toEqual([...EXPECTED_ENDPOINTS].sort());
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(EXPECTED_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("serviceGet targets the service resource with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.serviceGet(SERVICE_PARAMS);
    expect(result.name).toBe(SERVICE_NAME);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(SERVICE_LEVEL);
    expect(call?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("serviceCreateOrUpdate sends a JSON body and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const payload: Json = { location: "West US", sku: { name: "Developer" } };
    const result = await client.serviceCreateOrUpdate(SERVICE_PARAMS, payload);
    expect(result.id).toBe(SERVICE_LEVEL);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("serviceUpdate accepts a 202 Accepted long-running response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceUpdate(SERVICE_PARAMS, { tags: { env: "test" } });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("serviceDelete resolves for a 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.serviceDelete(SERVICE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(SERVICE_LEVEL);
  });

  test("serviceList and serviceListByResourceGroup hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = createClient({ fetch });
    const bySubscription = await client.serviceList({ subscriptionId: SUB_ID });
    expect(bySubscription.value).toHaveLength(1);
    const byResourceGroup = await client.serviceListByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(byResourceGroup.nextLink).toBe(SERVICE_LIST.nextLink);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/service`);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service`
    );
  });

  test("operationsList, serviceSkus and getSsoToken decode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/skus")) return json(SKU_LIST);
      if (url.pathname.endsWith("/getssotoken")) return json(SSO_TOKEN);
      return json(OPERATIONS);
    });
    const client = new OrchidClient({ fetch });
    const operations = await client.operationsList();
    expect(operations.value).toHaveLength(1);
    const skus = await client.serviceSkusListAvailableServiceSkus(SERVICE_PARAMS);
    expect(skus.value[0]?.sku?.name).toBe("Developer");
    const token = await client.serviceGetSsoToken(SERVICE_PARAMS);
    expect(token.redirectUri).toBe(SSO_TOKEN.redirectUri);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST"]);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.ApiManagement/operations");
  });

  test("backup and restore operations forward their request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch });
    const backup = {
      storageAccount: "storage",
      accessKey: "key",
      containerName: "container",
      backupName: "backup",
    };
    await client.serviceBackup(SERVICE_PARAMS, backup);
    await client.serviceRestore(SERVICE_PARAMS, backup);
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_LEVEL}/backup`);
    expect(calls[1]?.url.pathname).toBe(`${SERVICE_LEVEL}/restore`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(backup);
  });

  test("checkNameAvailability, network updates, certificate upload and hostname update", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/checkNameAvailability")) return json(NAME_AVAILABILITY);
      if (url.pathname.endsWith("/updatecertificate")) return json(CERTIFICATE);
      return json(SERVICE_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const availability = await client.serviceCheckNameAvailability({ subscriptionId: SUB_ID }, { name: SERVICE_NAME });
    expect(availability.nameAvailable).toBe(true);
    await client.serviceApplyNetworkConfigurationUpdates(SERVICE_PARAMS, { location: "West US" });
    const certificate = await client.serviceUploadCertificate(SERVICE_PARAMS, {
      type: "Proxy",
      certificate: "BASE64",
      certificate_password: "secret",
    });
    expect(certificate.thumbprint).toBe(CERTIFICATE.thumbprint);
    await client.serviceUpdateHostname(SERVICE_PARAMS, { delete: ["Portal"] });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/checkNameAvailability`
    );
    expect(calls[2]?.url.pathname).toBe(`${SERVICE_LEVEL}/updatecertificate`);
    expect(calls[3]?.url.pathname).toBe(`${SERVICE_LEVEL}/updatehostname`);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ delete: ["Portal"] });
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.serviceGet(SERVICE_PARAMS);
    await client.serviceGet(SERVICE_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SERVICE_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.serviceGet(SERVICE_PARAMS);
    expect(result.name).toBe(SERVICE_NAME);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serviceList({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serviceGet(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serviceList({ subscriptionId: SUB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(SERVICE_TEMPLATE, {
        subscriptionId: SUB_ID,
        resourceGroupName: RG,
        serviceName: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.ApiManagement/operations")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.serviceGet(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.serviceGet(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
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

  test("service_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_get");
    if (!tool) {
      throw new Error("service_get tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(SERVICE_NAME);
  });

  test("service_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_get", { ...SERVICE_PARAMS, serviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutating tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/getssotoken")) return json(SSO_TOKEN);
      if (url.pathname.endsWith("/skus")) return json(SKU_LIST);
      return json(SERVICE_RESOURCE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("service_create_or_update", {
      ...SERVICE_PARAMS,
      body: {
        location: "West US",
        sku: { name: "Developer" },
        properties: { publisherEmail: "a@b.c", publisherName: "P" },
      },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("service_update", { ...SERVICE_PARAMS, body: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const skus = await server.callTool("service_skus_list_available", SERVICE_PARAMS);
    expect(skus.isError).toBeUndefined();
    const token = await server.callTool("service_get_sso_token", SERVICE_PARAMS);
    expect(JSON.parse(token.content[0]?.text ?? "{}").redirectUri).toBe(SSO_TOKEN.redirectUri);
    const deleted = await server.callTool("service_delete", SERVICE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "GET", "POST", "DELETE"]);
  });

  test("lists services and operations from the subscription scope", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/providers/") ? json(OPERATIONS) : json(SERVICE_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const services = await server.callTool("service_list", { subscriptionId: SUB_ID });
    expect(services.isError).toBeUndefined();
    const byGroup = await server.callTool("service_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(byGroup.isError).toBeUndefined();
    const operations = await server.callTool("apim_operations_list", {});
    expect(JSON.parse(operations.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/service`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service`,
      "/providers/Microsoft.ApiManagement/operations",
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
