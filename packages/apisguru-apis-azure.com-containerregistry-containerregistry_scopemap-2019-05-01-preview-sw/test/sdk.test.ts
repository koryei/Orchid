import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerRegistryClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ScopeMap,
  type Token,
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

const BASE = "https://management.azure.com";
const REGISTRY = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "myResourceGroup",
  registryName: "myRegistry",
};
const REGISTRY_PATH =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/myResourceGroup/providers/Microsoft.ContainerRegistry/registries/myRegistry";
const REGISTRY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";
const SCOPE_MAP = { ...REGISTRY, scopeMapName: "myScopeMap" };
const TOKEN = { ...REGISTRY, tokenName: "myToken" };

const SCOPE_MAP_DOC: ScopeMap = {
  id: `${REGISTRY_PATH}/scopeMaps/myScopeMap`,
  name: "myScopeMap",
  type: "Microsoft.ContainerRegistry/registries/scopeMaps",
  properties: {
    actions: ["repositories/myrepository/contentWrite"],
    creationDate: "2017-03-01T23:14:37.0707808Z",
    provisioningState: "Succeeded",
    type: "IsUserDefined",
  },
};

const TOKEN_DOC: Token = {
  id: `${REGISTRY_PATH}/tokens/myToken`,
  name: "myToken",
  type: "Microsoft.ContainerRegistry/registries/tokens",
  properties: { scopeMapId: `${REGISTRY_PATH}/scopeMaps/myScopeMap`, status: "enabled" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${REGISTRY_TEMPLATE}/generateCredentials`,
      `GET ${REGISTRY_TEMPLATE}/scopeMaps`,
      `DELETE ${REGISTRY_TEMPLATE}/scopeMaps/{scopeMapName}`,
      `GET ${REGISTRY_TEMPLATE}/scopeMaps/{scopeMapName}`,
      `PATCH ${REGISTRY_TEMPLATE}/scopeMaps/{scopeMapName}`,
      `PUT ${REGISTRY_TEMPLATE}/scopeMaps/{scopeMapName}`,
      `GET ${REGISTRY_TEMPLATE}/tokens`,
      `DELETE ${REGISTRY_TEMPLATE}/tokens/{tokenName}`,
      `GET ${REGISTRY_TEMPLATE}/tokens/{tokenName}`,
      `PATCH ${REGISTRY_TEMPLATE}/tokens/{tokenName}`,
      `PUT ${REGISTRY_TEMPLATE}/tokens/{tokenName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContainerRegistryClient", () => {
  test("listScopeMaps hits the registry collection with api-version and auth headers", async () => {
    const payload = { value: [SCOPE_MAP_DOC] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ContainerRegistryClient({ fetch, token: "secret-token" });
    await expect(client.listScopeMaps(REGISTRY)).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`${REGISTRY_PATH}/scopeMaps`);
    expect(url.searchParams.get("api-version")).toBe("2019-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getScopeMap escapes the scope map name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SCOPE_MAP_DOC));
    const client = createClient({ fetch });
    await expect(client.getScopeMap(SCOPE_MAP)).resolves.toEqual(SCOPE_MAP_DOC);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/scopeMaps/myScopeMap`);
  });

  test("createScopeMap sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SCOPE_MAP_DOC, 201));
    const client = new ContainerRegistryClient({ fetch });
    const body: ScopeMap = { properties: { actions: ["repositories/myrepository/pull"] } };
    await expect(client.createScopeMap(SCOPE_MAP, body)).resolves.toEqual(SCOPE_MAP_DOC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateScopeMap sends PATCH and deleteScopeMap tolerates 202 and 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(SCOPE_MAP_DOC)
        : call === 2
          ? new Response(null, { status: 202 })
          : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.updateScopeMap(SCOPE_MAP, { properties: { description: "updated" } })
    ).resolves.toEqual(SCOPE_MAP_DOC);
    expect(calls[0]?.method).toBe("PATCH");
    await expect(client.deleteScopeMap(SCOPE_MAP)).resolves.toEqual({ status: 202 });
    await expect(client.deleteScopeMap(SCOPE_MAP)).resolves.toEqual({ status: 204 });
  });

  test("getToken and listTokens decode the token payloads", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TOKEN_DOC) : json({ value: [TOKEN_DOC] })
    );
    const client = createClient({ fetch });
    await expect(client.getToken(TOKEN)).resolves.toEqual(TOKEN_DOC);
    await expect(client.listTokens(REGISTRY)).resolves.toEqual({ value: [TOKEN_DOC] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tokens/myToken`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/tokens`);
  });

  test("createToken and updateToken forward bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN_DOC));
    const client = createClient({ fetch });
    await expect(client.createToken(TOKEN, TOKEN_DOC)).resolves.toEqual(TOKEN_DOC);
    await expect(
      client.updateToken(TOKEN, { properties: { status: "disabled" } })
    ).resolves.toEqual(TOKEN_DOC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { status: "disabled" } });
  });

  test("generateCredentials returns undefined on a 202 accepted response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(
      client.generateCredentials(REGISTRY, { name: "password1", tokenId: "token-resource-id" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REGISTRY_PATH}/generateCredentials`);
  });

  test("listAllScopeMaps follows nextLink within the same origin", async () => {
    const nextLink = `${BASE}${REGISTRY_PATH}/scopeMaps?api-version=2019-05-01-preview&$skiptoken=page2`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [SCOPE_MAP_DOC], nextLink }) : json({ value: [{ name: "second" }] })
    );
    const client = createClient({ fetch });
    const all = await client.listAllScopeMaps(REGISTRY);
    expect(all.map((entry) => entry.name)).toEqual(["myScopeMap", "second"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SCOPE_MAP_DOC)
    );
    const client = new ContainerRegistryClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getScopeMap(SCOPE_MAP)).resolves.toEqual(SCOPE_MAP_DOC);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new ContainerRegistryClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listTokens(REGISTRY).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection and non-http base URLs", async () => {
    const client = new ContainerRegistryClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/scopeMaps/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/scopeMaps", { $filter: "a\r\nHost: evil" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new ContainerRegistryClient({ baseUrl: "ftp://example.test" }).buildUrl("/tokens")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new ContainerRegistryClient({
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).getToken(TOKEN)
    ).rejects.toThrow("HTTP 500");
  });

  test("rejects an out-of-origin nextLink", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://attacker.test/steal?api-version=1" })
    );
    const client = createClient({ fetch });
    await expect(client.listTokens(REGISTRY)).resolves.toEqual({
      value: [],
      nextLink: "https://attacker.test/steal?api-version=1",
    });
    await expect(client.listAllTokens(REGISTRY)).rejects.toThrow("nextLink origin mismatch");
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

  test("scope_maps_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SCOPE_MAP_DOC));
    const tools = createMcpTools(new ContainerRegistryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "scope_maps_get");
    if (!tool) {
      throw new Error("scope_maps_get tool missing");
    }
    const result = await tool.handler(SCOPE_MAP);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SCOPE_MAP_DOC));
  });

  test("tokens_get validates the name pattern and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json("unauthorized", 401));
    const server = createMcpServer(new ContainerRegistryClient({ fetch }));
    const invalid = await server.callTool("tokens_get", { ...TOKEN, tokenName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tokens_get", TOKEN);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("scope_maps_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SCOPE_MAP_DOC, 201));
    const server = createMcpServer(new ContainerRegistryClient({ fetch }));
    const result = await server.callTool("scope_maps_create", {
      ...SCOPE_MAP,
      body: { properties: { actions: ["repositories/myrepository/pull"] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { actions: ["repositories/myrepository/pull"] },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("tokens_update rejects an invalid status enum", async () => {
    const server = createMcpServer(new ContainerRegistryClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("tokens_update", {
      ...TOKEN,
      body: { properties: { status: "paused" } },
    });
    expect(result.isError).toBe(true);
  });
});
