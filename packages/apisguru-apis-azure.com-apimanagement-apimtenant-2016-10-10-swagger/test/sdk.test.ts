import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_GIT_PATH,
  ACCESS_GIT_TEMPLATE,
  ACCESS_INFORMATION,
  ACCESS_PATH,
  ACCESS_TEMPLATE,
  CONFIG_PATH,
  CONFIG_TEMPLATE,
  OPERATION_RESULT,
  POLICY_PATH,
  POLICY_TEMPLATE,
  POLICY_XML,
  SERVICE_PARAMS,
  SERVICE_TEMPLATE,
  SYNC_STATE,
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

function text(body: string, status = 200, contentType = "application/vnd.ms-azure-apim.policy+xml"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

const EXPECTED_ENDPOINTS = [
  `GET ${ACCESS_TEMPLATE}`,
  `PATCH ${ACCESS_TEMPLATE}`,
  `GET ${ACCESS_GIT_TEMPLATE}`,
  `POST ${ACCESS_GIT_TEMPLATE}/regeneratePrimaryKey`,
  `POST ${ACCESS_GIT_TEMPLATE}/regenerateSecondaryKey`,
  `POST ${ACCESS_TEMPLATE}/regeneratePrimaryKey`,
  `POST ${ACCESS_TEMPLATE}/regenerateSecondaryKey`,
  `POST ${CONFIG_TEMPLATE}/deploy`,
  `POST ${CONFIG_TEMPLATE}/save`,
  `GET ${CONFIG_TEMPLATE}/syncState`,
  `POST ${CONFIG_TEMPLATE}/validate`,
  `DELETE ${POLICY_TEMPLATE}`,
  `GET ${POLICY_TEMPLATE}`,
  `PUT ${POLICY_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("tenantAccessGet sends api-version and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_INFORMATION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.tenantAccessGet(SERVICE_PARAMS);
    expect(result).toEqual(ACCESS_INFORMATION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(ACCESS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("tenantAccessUpdate PATCHes the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.tenantAccessUpdate(SERVICE_PARAMS, { enabled: false }, "*");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(ACCESS_PATH);
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enabled: false });
  });

  test("tenantAccessGitGet resolves a lazily refreshed token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_INFORMATION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.tenantAccessGitGet(SERVICE_PARAMS);
    expect(calls[0]?.url.pathname).toBe(ACCESS_GIT_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("regenerate key operations POST to their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.tenantAccessGitRegeneratePrimaryKey(SERVICE_PARAMS);
    await client.tenantAccessGitRegenerateSecondaryKey(SERVICE_PARAMS);
    await client.tenantAccessRegeneratePrimaryKey(SERVICE_PARAMS);
    await client.tenantAccessRegenerateSecondaryKey(SERVICE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCESS_GIT_PATH}/regeneratePrimaryKey`,
      `${ACCESS_GIT_PATH}/regenerateSecondaryKey`,
      `${ACCESS_PATH}/regeneratePrimaryKey`,
      `${ACCESS_PATH}/regenerateSecondaryKey`,
    ]);
    expect(calls.every((call) => call.body === null)).toBe(true);
  });

  test("tenantConfigurationDeploy and Validate POST branch parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_RESULT));
    const client = new OrchidClient({ fetch });
    const deployed = await client.tenantConfigurationDeploy(SERVICE_PARAMS, { branch: "master", force: true });
    const validated = await client.tenantConfigurationValidate(SERVICE_PARAMS, { branch: "dev" });
    expect(deployed).toEqual(OPERATION_RESULT);
    expect(validated).toEqual(OPERATION_RESULT);
    expect(calls[0]?.url.pathname).toBe(`${CONFIG_PATH}/deploy`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ branch: "master", force: true });
    expect(calls[1]?.url.pathname).toBe(`${CONFIG_PATH}/validate`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ branch: "dev" });
  });

  test("tenantConfigurationSave posts the save parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.tenantConfigurationSave(SERVICE_PARAMS, { branch: "master" });
    expect(result.status).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(`${CONFIG_PATH}/save`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("tenantConfigurationSyncStateGet returns the sync state contract", async () => {
    const { fetch, calls } = mockFetch(() => json(SYNC_STATE));
    const client = new OrchidClient({ fetch });
    const result = await client.tenantConfigurationSyncStateGet(SERVICE_PARAMS);
    expect(result.isGitEnabled).toBe(true);
    expect(calls[0]?.url.pathname).toBe(`${CONFIG_PATH}/syncState`);
  });

  test("tenantPolicyCreateOrUpdate sends the XML policy body with its content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.tenantPolicyCreateOrUpdate(SERVICE_PARAMS, POLICY_XML, "*");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.ms-azure-apim.policy+xml");
    expect(calls[0]?.body).toBe(POLICY_XML);
  });

  test("tenantPolicyGet returns the raw policy text and tenantPolicyDelete resolves undefined", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? text(POLICY_XML) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.tenantPolicyGet(SERVICE_PARAMS)).resolves.toBe(POLICY_XML);
    await expect(client.tenantPolicyDelete(SERVICE_PARAMS, "*")).resolves.toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(ACCESS_INFORMATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantAccessGet(SERVICE_PARAMS)).resolves.toEqual(ACCESS_INFORMATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tenantAccessGet(SERVICE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.tenantPolicyDelete(SERVICE_PARAMS, "*")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantAccessGet(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(`${SERVICE_TEMPLATE}/tenant`, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" })).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(ACCESS_INFORMATION));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.tenantAccessGet(SERVICE_PARAMS)).rejects.toThrow("CRLF");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tenantAccessGet(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ACCESS_INFORMATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCESS_INFORMATION));
  });

  test("tenant_access_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_access_get", { ...SERVICE_PARAMS, serviceName: "1invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_access_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("tenant_policy_create_or_update forwards the policy and ifMatch", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_policy_create_or_update", {
      ...SERVICE_PARAMS,
      ifMatch: "*",
      policy: POLICY_XML,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(POLICY_XML);
  });

  test("tenant_configuration_save forwards the branch and force flag", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_configuration_save", {
      ...SERVICE_PARAMS,
      branch: "master",
      force: true,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${CONFIG_PATH}/save`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ branch: "master", force: true });
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATION_RESULT));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
