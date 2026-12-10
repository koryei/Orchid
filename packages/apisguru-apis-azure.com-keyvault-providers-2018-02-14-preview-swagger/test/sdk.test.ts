import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultProvidersClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  operationListResultSchema,
} from "../src/mcp";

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

const OPERATIONS_PATH = "/providers/Microsoft.KeyVault/operations";
const OPERATIONS: OperationListResult = {
  nextLink: "",
  value: [
    {
      name: "Microsoft.KeyVault/vaults/read",
      origin: "user,system",
      display: {
        provider: "Microsoft Key Vault",
        resource: "Key Vault",
        operation: "View Key Vault",
        description: "View the properties of a key vault",
      },
      properties: {
        serviceSpecification: {
          logSpecifications: [{ name: "AuditEvent", displayName: "Audit Logs", blobDuration: "PT1H" }],
        },
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${OPERATIONS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultProvidersClient", () => {
  test("listOperations targets the Azure host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new KeyVaultProvidersClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-02-14-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("createClient honours baseUrl and apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://management.example.test/tenant",
      apiVersion: "2099-01-01",
    });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.example.test");
    expect(url.pathname).toBe(`/tenant${OPERATIONS_PATH}`);
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("listAllOperations follows nextLink until the last page", async () => {
    const nextLink = `${OPERATIONS_PATH}?$skiptoken=page-2`;
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === "page-2"
        ? json({ value: [{ name: "second" }] })
        : json({ nextLink, value: [{ name: "first" }] })
    );
    const client = createClient({ fetch });
    const all = await client.listAllOperations();
    expect(all.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.get("$skiptoken")).toBe("page-2");
    expect(second.searchParams.get("api-version")).toBe("2018-02-14-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new KeyVaultProvidersClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KeyVaultProvidersClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("retries network failures and forwards an abort signal", async () => {
    let attempts = 0;
    const recovering: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return json({ value: [] });
    };
    const client = new KeyVaultProvidersClient({ fetch: recovering, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);

    const controller = new AbortController();
    controller.abort();
    const aborting = new KeyVaultProvidersClient({
      fetch: async (_input, init) => {
        if (init?.signal?.aborted) {
          throw new Error("aborted");
        }
        return json({ value: [] });
      },
      maxRetries: 0,
    });
    await expect(aborting.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects malformed JSON, CRLF headers, cross-origin nextLink and bad protocols", async () => {
    const malformed = new KeyVaultProvidersClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const injected = new KeyVaultProvidersClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "a\r\nb",
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    const hostile = new KeyVaultProvidersClient({
      fetch: mockFetch(() => json({ nextLink: "https://evil.example.test/steal", value: [] })).fetch,
    });
    await expect(hostile.listAllOperations()).rejects.toThrow("nextLink origin mismatch (SSRF blocked)");

    expect(() =>
      new KeyVaultProvidersClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes a strict Zod tool with an executable handler per OpenAPI operation", () => {
    for (const entry of SDK_ENDPOINTS) {
      const matching = MCP_TOOLS.filter(
        (tool) => tool.method === entry.method && tool.path === entry.path
      );
      expect(matching.length).toBeGreaterThan(0);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const emptyTools = MCP_TOOLS.filter((tool) => tool.name !== "keyvault_operations_search");
    for (const tool of emptyTools) {
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
    expect(operationListResultSchema.safeParse({ value: [{ name: "op" }] }).success).toBe(true);
    expect(operationListResultSchema.safeParse({ value: [{ name: 42 }] }).success).toBe(false);
  });

  test("keyvault_operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new KeyVaultProvidersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "keyvault_operations_list");
    if (!tool) {
      throw new Error("keyvault_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
    expect(calls[0]?.method).toBe("GET");
  });

  test("keyvault_operations_search filters the catalogue by query", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new KeyVaultProvidersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "keyvault_operations_search");
    if (!tool) {
      throw new Error("keyvault_operations_search tool missing");
    }
    const hit = await tool.handler({ query: "VAULT" });
    expect(hit.isError).toBeUndefined();
    expect(JSON.parse(hit.content[0]?.text ?? "[]")).toHaveLength(1);

    const miss = await tool.handler({ query: "nonexistent-resource" });
    expect(JSON.parse(miss.content[0]?.text ?? "null")).toEqual([]);

    const invalid = await tool.handler({ query: "" });
    expect(invalid.isError).toBe(true);
  });

  test("server reports HTTP failures, invalid input and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultProvidersClient({ fetch }));
    const failure = await server.callTool("keyvault_operations_list_all", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const invalid = await server.callTool("keyvault_operations_list", { apiVersion: 42 });
    expect(invalid.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
