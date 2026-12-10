import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiManagementServiceNameAvailabilityResult,
  type ApiManagementServiceResource,
  type ApiManagementServiceUpdateHostnameParameters,
  type ApiManagementServiceUploadCertificateParameters,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
      url: url.toString(),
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

function parseSent(body: string | undefined): unknown {
  return body === undefined ? undefined : JSON.parse(body);
}

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const PROVIDER_TEMPLATE = "/providers/Microsoft.ApiManagement";
const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}";
const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service";
const SERVICE_NAME_PATH = `${SERVICE_PATH}/apimService1`;
const SERVICE_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/resourceGroups/{resourceGroupName}${PROVIDER_TEMPLATE}/service/{serviceName}`;

const SERVICE_RESOURCE: ApiManagementServiceResource = {
  id: SERVICE_NAME_PATH,
  location: "West US",
  name: "apimService1",
  properties: { publisherEmail: "admin@contoso.com", publisherName: "Contoso" },
  sku: { capacity: 1, name: "Developer" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    const expected = [
      `GET ${PROVIDER_TEMPLATE}/operations`,
      `POST ${SUBSCRIPTION_TEMPLATE}${PROVIDER_TEMPLATE}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_TEMPLATE}${PROVIDER_TEMPLATE}/service`,
      `GET ${SUBSCRIPTION_TEMPLATE}/resourceGroups/{resourceGroupName}${PROVIDER_TEMPLATE}/service`,
      `DELETE ${SERVICE_TEMPLATE}`,
      `GET ${SERVICE_TEMPLATE}`,
      `PATCH ${SERVICE_TEMPLATE}`,
      `PUT ${SERVICE_TEMPLATE}`,
      `POST ${SERVICE_TEMPLATE}/applynetworkconfigurationupdates`,
      `POST ${SERVICE_TEMPLATE}/backup`,
      `POST ${SERVICE_TEMPLATE}/getssotoken`,
      `POST ${SERVICE_TEMPLATE}/restore`,
      `POST ${SERVICE_TEMPLATE}/updatehostname`,
      `POST ${SERVICE_TEMPLATE}/uploadcertificate`,
    ];
    expect(keys.length).toBe(expected.length);
    for (const key of expected) {
      expect(keys).toContain(key);
    }
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList sends api-version and decodes the operation list", async () => {
    const payload = { value: [{ name: "Microsoft.ApiManagement/service/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PROVIDER_TEMPLATE}/operations`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serviceCheckNameAvailability posts the JSON body", async () => {
    const payload: ApiManagementServiceNameAvailabilityResult = {
      message: "",
      nameAvailable: true,
      reason: "Valid",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: "subid", accessToken: "token-value" });
    await expect(
      client.serviceCheckNameAvailability({ body: { name: "apimService1" } })
    ).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(parseSent(calls[0]?.body)).toEqual({ name: "apimService1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("serviceList and serviceListByResourceGroup target the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.serviceList({ subscriptionId: "subid" });
    await client.serviceListByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/subid${PROVIDER_TEMPLATE}/service`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(SERVICE_PATH);
  });

  test("serviceGet encodes path parameters and honours a custom base url", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.serviceGet(SERVICE);
    expect(result).toEqual(SERVICE_RESOURCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(SERVICE_NAME_PATH);
  });

  test("serviceCreateOrUpdate sends PUT with the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    await client.serviceCreateOrUpdate({ ...SERVICE, body: SERVICE_RESOURCE });
    expect(calls[0]?.method).toBe("PUT");
    expect(parseSent(calls[0]?.body)).toEqual(SERVICE_RESOURCE);
  });

  test("serviceUpdate sends PATCH with the update parameters", async () => {
    const body = { properties: { publisherName: "Contoso Vnext" } };
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch });
    await client.serviceUpdate({ ...SERVICE, body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(parseSent(calls[0]?.body)).toEqual(body);
  });

  test("serviceDelete resolves for 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.serviceDelete(SERVICE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_NAME_PATH);
  });

  test("serviceApplyNetworkConfigurationUpdates forwards the optional location", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch });
    await client.serviceApplyNetworkConfigurationUpdates({ ...SERVICE, location: "West US" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVICE_NAME_PATH}/applynetworkconfigurationupdates`
    );
    expect(parseSent(calls[0]?.body)).toEqual({ location: "West US" });
  });

  test("serviceBackup and serviceRestore post the backup parameters", async () => {
    const body = {
      accessKey: "key",
      backupName: "backup",
      containerName: "container",
      storageAccount: "account",
    };
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const client = new OrchidClient({ fetch });
    await client.serviceBackup({ ...SERVICE, body });
    await client.serviceRestore({ ...SERVICE, body });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_NAME_PATH}/backup`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_NAME_PATH}/restore`);
    expect(parseSent(calls[1]?.body)).toEqual(body);
  });

  test("serviceGetSsoToken posts without a body", async () => {
    const payload = { redirectUri: "https://apimService1.portal.azure-api.net:443/signin-sso" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.serviceGetSsoToken(SERVICE)).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_NAME_PATH}/getssotoken`);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("serviceUpdateHostname and serviceUploadCertificate post their payloads", async () => {
    const hostnameBody: ApiManagementServiceUpdateHostnameParameters = {
      delete: ["Portal"],
      update: [],
    };
    const certificate: ApiManagementServiceUploadCertificateParameters = {
      certificate: "base64",
      certificate_password: "secret",
      type: "Proxy",
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/uploadcertificate")
        ? json({ expiry: "2018-03-17T21:55:07+00:00", subject: "CN=*.contoso.com", thumbprint: "DE57" })
        : json(SERVICE_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    await client.serviceUpdateHostname({ ...SERVICE, body: hostnameBody });
    const info = await client.serviceUploadCertificate({ ...SERVICE, body: certificate });
    expect(parseSent(calls[0]?.body)).toEqual(hostnameBody);
    expect(parseSent(calls[1]?.body)).toEqual(certificate);
    expect(info.thumbprint).toBe("DE57");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serviceList({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serviceGet(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serviceGet(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/service")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/service", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
    expect(() =>
      httpClient.serviceGet({ resourceGroupName: "rg1", serviceName: "apim1" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.serviceGet(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ApiManagement/service/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_operations_list");
    if (!tool) {
      throw new Error("api_management_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("service get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_management_service_get", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_service_get", SERVICE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("service delete handler returns an acknowledgement", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_service_delete", SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("create or update handler forwards a validated service resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_service_create_or_update", {
      ...SERVICE,
      body: SERVICE_RESOURCE,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(parseSent(calls[0]?.body)).toEqual(SERVICE_RESOURCE);
  });

  test("backup handler rejects an incomplete backup parameter body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_service_backup", {
      ...SERVICE,
      body: { backupName: "backup" },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
