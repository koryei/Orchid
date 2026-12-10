import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RegisteredIdentitiesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UnregisterIdentityParams,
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

const PARAMS: UnregisterIdentityParams = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg1",
  vaultName: "vault1",
  identityName: "container1",
};
const EXPECTED_PATH = `/subscriptions/${PARAMS.subscriptionId}/resourceGroups/${PARAMS.resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/${PARAMS.vaultName}/registeredIdentities/${PARAMS.identityName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/registeredIdentities/{identityName}",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ProtectionContainers_Unregister");
  });
});

describe("RegisteredIdentitiesClient", () => {
  test("unregisterIdentity issues DELETE against the management host with api-version", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RegisteredIdentitiesClient({ fetch, token: "secret-token" });
    await expect(client.unregisterIdentity(PARAMS)).resolves.toBeUndefined();

    const call = calls[0];
    expect(call?.method).toBe("DELETE");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(EXPECTED_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("createClient honours custom baseUrl, apiVersion and headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/",
      apiVersion: "2099-01-01",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.unregisterIdentity(PARAMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : new Response(null, { status: 204 })
    );
    const client = new RegisteredIdentitiesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.unregisterIdentity(PARAMS)).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when 503 persists", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RegisteredIdentitiesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.unregisterIdentity(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters and cross-origin base URLs", async () => {
    const client = new RegisteredIdentitiesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.unregisterIdentity({ ...PARAMS, identityName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.unregisterIdentity({ ...PARAMS, vaultName: "" })).rejects.toThrow(
      "Missing path parameter: vaultName"
    );
    expect(() =>
      new RegisteredIdentitiesClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = new RegisteredIdentitiesClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(client.unregisterIdentity(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("forwards the caller abort signal to the transport", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => {
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true }
        );
      });
    const client = new RegisteredIdentitiesClient({ fetch: fetchImpl, maxRetries: 0 });
    const pending = client.unregisterIdentity(PARAMS, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("Aborted");
  });
});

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

  test("protection_containers_unregister handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new RegisteredIdentitiesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "protection_containers_unregister");
    if (!tool) {
      throw new Error("protection_containers_unregister tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(EXPECTED_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RegisteredIdentitiesClient({ fetch }));
    const invalid = await server.callTool("protection_containers_unregister", {
      ...PARAMS,
      identityName: "",
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("protection_containers_unregister", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools reports every tool", async () => {
    const server = createMcpServer(
      new RegisteredIdentitiesClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-recoveryservicesbackup-registeredidentities-2016-06-01-swagger"
    );
  });
});
