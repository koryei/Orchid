import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BACKUP_PARAMS,
  CERTIFICATE,
  CHECK_NAME_TEMPLATE,
  NAME_AVAILABILITY,
  OPERATIONS,
  OPERATIONS_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE,
  SERVICE_COLLECTION_TEMPLATE,
  SERVICE_NAME,
  SERVICE_PATH,
  SERVICE_TEMPLATE,
  SERVICES,
  SSO_TOKEN,
  SUBSCRIPTION_SERVICES_TEMPLATE,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const GROUP_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP } as const;

function call(calls: Recorded[], index: number): Recorded {
  const entry = calls[index];
  if (!entry) {
    throw new Error(`missing recorded call #${index}`);
  }
  return entry;
}

describe("SDK endpoint manifest", () => {
  test("covers all 15 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${OPERATIONS_TEMPLATE}`,
      `POST ${CHECK_NAME_TEMPLATE}`,
      `GET ${SUBSCRIPTION_SERVICES_TEMPLATE}`,
      `GET ${SERVICE_COLLECTION_TEMPLATE}`,
      `DELETE ${SERVICE_TEMPLATE}`,
      `GET ${SERVICE_TEMPLATE}`,
      `PATCH ${SERVICE_TEMPLATE}`,
      `PUT ${SERVICE_TEMPLATE}`,
      `POST ${SERVICE_TEMPLATE}/applynetworkconfigurationupdates`,
      `POST ${SERVICE_TEMPLATE}/backup`,
      `POST ${SERVICE_TEMPLATE}/getssotoken`,
      `POST ${SERVICE_TEMPLATE}/managedeployments`,
      `POST ${SERVICE_TEMPLATE}/restore`,
      `POST ${SERVICE_TEMPLATE}/updatehostname`,
      `POST ${SERVICE_TEMPLATE}/uploadcertificate`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("servicesGet hits the service path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.servicesGet(SERVICE_PARAMS);
    expect(result).toEqual(SERVICE);
    expect(calls).toHaveLength(1);
    expect(call(calls, 0).url.origin).toBe("https://management.azure.com");
    expect(call(calls, 0).url.pathname).toBe(SERVICE_PATH);
    expect(call(calls, 0).url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(call(calls, 0).method).toBe("GET");
    expect(call(calls, 0).headers.get("Accept")).toBe("application/json");
    expect(call(calls, 0).headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("operationsList targets the provider operations path", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = createClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.display?.operation).toBe("read");
    expect(call(calls, 0).url.pathname).toBe(OPERATIONS_TEMPLATE);
    expect(call(calls, 0).method).toBe("GET");
  });

  test("servicesCheckNameAvailability posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesCheckNameAvailability(SUB_ID, { name: "orchid-apim" });
    expect(result.nameAvailable).toBe(true);
    expect(call(calls, 0).url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/checkNameAvailability`
    );
    expect(call(calls, 0).method).toBe("POST");
    expect(call(calls, 0).headers.get("Content-Type")).toBe("application/json");
    expect(call(calls, 0).body).toBe(JSON.stringify({ name: "orchid-apim" }));
  });

  test("list operations keep the trailing slash of the spec path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICES));
    const client = new OrchidClient({ fetch });
    await client.servicesList(SUB_ID);
    await client.servicesListByResourceGroup(GROUP_PARAMS);
    expect(call(calls, 0).url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/service/`);
    expect(call(calls, 1).url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/`
    );
  });

  test("create, update and delete use PUT, PATCH and DELETE with the right payloads", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch });
    const created = await client.servicesCreateOrUpdate(SERVICE_PARAMS, SERVICE);
    const updated = await client.servicesUpdate(SERVICE_PARAMS, { tags: { team: "orchid" } });
    const deleted = await client.servicesDelete(SERVICE_PARAMS);
    expect(created).toEqual(SERVICE);
    expect(updated).toEqual(SERVICE);
    expect(deleted).toBeUndefined();
    expect(calls.map((entry) => entry.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(call(calls, 0).body).toBe(JSON.stringify(SERVICE));
    expect(call(calls, 1).body).toBe(JSON.stringify({ tags: { team: "orchid" } }));
    expect(call(calls, 2).body).toBeNull();
  });

  test("action operations post to their sub-paths and return typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/getssotoken")) return json(SSO_TOKEN);
      if (url.pathname.endsWith("/uploadcertificate")) return json(CERTIFICATE);
      return json(SERVICE);
    });
    const client = new OrchidClient({ fetch });
    const sso = await client.servicesGetSsoToken(SERVICE_PARAMS);
    const cert = await client.servicesUploadCertificate(SERVICE_PARAMS, {
      type: "Proxy",
      certificate: "base64-cert",
      certificate_password: "secret",
    });
    await client.servicesApplyNetworkConfigurationUpdates(SERVICE_PARAMS);
    await client.servicesBackup(SERVICE_PARAMS, BACKUP_PARAMS);
    await client.servicesRestore(SERVICE_PARAMS, BACKUP_PARAMS);
    await client.servicesManageDeployments(SERVICE_PARAMS, { location: "West US", skuType: "Developer" });
    await client.servicesUpdateHostname(SERVICE_PARAMS, { delete: ["Portal"] });
    expect(sso.redirect_uri).toBe(SSO_TOKEN.redirect_uri);
    expect(cert.thumbprint).toBe(CERTIFICATE.thumbprint);
    expect(calls.map((entry) => entry.method)).toEqual(["POST", "POST", "POST", "POST", "POST", "POST", "POST"]);
    expect(calls.map((entry) => entry.url.pathname)).toEqual([
      `${SERVICE_PATH}/getssotoken`,
      `${SERVICE_PATH}/uploadcertificate`,
      `${SERVICE_PATH}/applynetworkconfigurationupdates`,
      `${SERVICE_PATH}/backup`,
      `${SERVICE_PATH}/restore`,
      `${SERVICE_PATH}/managedeployments`,
      `${SERVICE_PATH}/updatehostname`,
    ]);
    expect(call(calls, 3).body).toBe(JSON.stringify(BACKUP_PARAMS));
    expect(call(calls, 6).body).toBe(JSON.stringify({ delete: ["Portal"] }));
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.servicesGet({ ...SERVICE_PARAMS, resourceGroupName: "rg name" });
    expect(call(calls, 0).url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`
    );
  });

  test("resolves function access tokens lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.servicesGet(SERVICE_PARAMS);
    await client.servicesGet(SERVICE_PARAMS);
    expect(refreshes).toBe(2);
    expect(call(calls, 0).headers.get("Authorization")).toBe("Bearer token-1");
    expect(call(calls, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, index) =>
      index === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesGet(SERVICE_PARAMS)).resolves.toEqual(SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.servicesGet(SERVICE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.servicesGet(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.servicesGet(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.servicesGet(SERVICE_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects non-http base URLs and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: SUB_ID })).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.servicesGet(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("services_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_services_get");
    if (!tool) {
      throw new Error("api_management_services_get tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE));
  });

  test("validates input and reports HTTP failures as error results", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_management_services_get", {
      ...SERVICE_PARAMS,
      serviceName: "-bad name-",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("api_management_services_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SERVICES)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
