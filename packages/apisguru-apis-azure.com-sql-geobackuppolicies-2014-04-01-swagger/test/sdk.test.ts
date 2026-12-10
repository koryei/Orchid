import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATABASE_PARAMS,
  DATABASE_PATH,
  POLICIES,
  POLICIES_PATH,
  POLICIES_TEMPLATE,
  POLICY,
  POLICY_PARAMS,
  POLICY_PATH,
  POLICY_TEMPLATE,
  RG,
  SERVER_NAME,
  SUB_ID,
  UPDATE_BODY,
} from "./fixtures";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POLICIES_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "GeoBackupPolicies_ListByDatabase",
      "GeoBackupPolicies_Get",
      "GeoBackupPolicies_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("geoBackupPoliciesListByDatabase targets the database policy collection", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICIES));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.geoBackupPoliciesListByDatabase(DATABASE_PARAMS);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("geoBackupPoliciesGet interpolates every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    const policy = await client.geoBackupPoliciesGet(POLICY_PARAMS);
    expect(policy.name).toBe("Default");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toContain(DATABASE_PATH);
  });

  test("geoBackupPoliciesCreateOrUpdate sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch });
    const updated = await client.geoBackupPoliciesCreateOrUpdate(POLICY_PARAMS, UPDATE_BODY);
    expect(updated.name).toBe("Default");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("honours an api-version override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICIES));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.geoBackupPoliciesListByDatabase(DATABASE_PARAMS, { apiVersion: "2014-04-01-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.geoBackupPoliciesGet(POLICY_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.geoBackupPoliciesListByDatabase(DATABASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.geoBackupPoliciesGet(POLICY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.geoBackupPoliciesListByDatabase(DATABASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/servers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(POLICIES));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.geoBackupPoliciesListByDatabase(DATABASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list and get handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/Default") ? json(POLICY) : json(POLICIES)));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "geo_backup_policies_list_by_database");
    const getTool = tools.find((entry) => entry.name === "geo_backup_policies_get");
    if (!listTool || !getTool) {
      throw new Error("expected MCP tools are missing");
    }
    const listed = await listTool.handler(DATABASE_PARAMS);
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(1);
    const fetched = await getTool.handler({ ...POLICY_PARAMS, apiVersion: "2014-04-01" });
    expect(fetched.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([POLICIES_PATH, POLICY_PATH]);
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("geo_backup_policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      serverName: SERVER_NAME,
      databaseName: "testdw",
      geoBackupPolicyName: "NotDefault",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("geo_backup_policies_get", POLICY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update handler round-trips through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("geo_backup_policies_create_or_update", {
      ...POLICY_PARAMS,
      body: UPDATE_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("Default");
    expect(calls.map((call) => call.method)).toEqual(["PUT"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
