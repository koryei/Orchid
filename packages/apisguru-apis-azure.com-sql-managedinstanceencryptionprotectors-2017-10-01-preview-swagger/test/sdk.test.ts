import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedInstanceEncryptionProtectorsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedInstanceEncryptionProtector,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "sqlcrudtest-7398";
const INSTANCE = "sqlcrudtest-4645";
const PROTECTOR = "current";
const TEMPLATE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/encryptionProtector";
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/managedInstances/${INSTANCE}/encryptionProtector`;

const protector: ManagedInstanceEncryptionProtector = {
  id: `${BASE_PATH}/${PROTECTOR}`,
  kind: "azurekeyvault",
  name: PROTECTOR,
  properties: {
    serverKeyName: "someVault_someKey_01234567890123456789012345678901",
    serverKeyType: "AzureKeyVault",
    uri: "https://someVault.vault.azure.net/keys/someKey/01234567890123456789012345678901",
  },
  type: "Microsoft.Sql/managedInstances/encryptionProtector",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_BASE}`,
      `GET ${TEMPLATE_BASE}/{encryptionProtectorName}`,
      `PUT ${TEMPLATE_BASE}/{encryptionProtectorName}`,
      `POST ${TEMPLATE_BASE}/{encryptionProtectorName}/revalidate`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagedInstanceEncryptionProtectorsClient", () => {
  test("listByInstance targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [protector], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagedInstanceEncryptionProtectorsClient({ fetch, token: "secret-token" });
    const result = await client.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(protector));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE, PROTECTOR);
    expect(result).toEqual(protector);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/${PROTECTOR}`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(protector));
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE, PROTECTOR, protector);
    expect(created).toEqual(protector);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(protector);
  });

  test("revalidate posts and resolves on 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(client.revalidate(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE, PROTECTOR)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${PROTECTOR}/revalidate`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(protector)
    );
    const client = new ManagedInstanceEncryptionProtectorsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE, PROTECTOR)).resolves.toEqual(protector);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ManagedInstanceEncryptionProtectorsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await clientError(() => failing.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE));
    expect(error.status).toBe(503);
    expect(error.body).toEqual({ message: "down" });
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", INSTANCE, PROTECTOR)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    await expect(traversal.get("", RESOURCE_GROUP, INSTANCE, PROTECTOR)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch, token: "bad\r\nX-Evil: 1" });
    await expect(client.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

async function clientError(run: () => Promise<unknown>): Promise<ApiError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected the request to fail");
}

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_instance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [protector] }));
    const tools = createMcpTools(new ManagedInstanceEncryptionProtectorsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_instance_encryption_protectors_list_by_instance");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [protector] });
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ManagedInstanceEncryptionProtectorsClient({ fetch }));
    const invalid = await server.callTool("managed_instance_encryption_protectors_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
      encryptionProtectorName: "not-current",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_instance_encryption_protectors_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
      encryptionProtectorName: PROTECTOR,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(protector));
    const server = createMcpServer(new ManagedInstanceEncryptionProtectorsClient({ fetch }));
    const result = await server.callTool("managed_instance_encryption_protectors_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
      encryptionProtectorName: PROTECTOR,
      body: { properties: { serverKeyType: "ServiceManaged" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { serverKeyType: "ServiceManaged" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
