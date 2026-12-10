import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateLinkResources";
const PATH_PARAMS = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "Default",
  serverName: "test-svr",
};
const LIST_PATH = expandPath(LIST_TEMPLATE, PATH_PARAMS);

const sampleResource = {
  id: "subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.DBforMariaDB/servers/test-svr/privateLinkResources/plr",
  name: "plr",
  type: "Microsoft.DBforMariaDB/servers/privateLinkResources",
  properties: { groupId: "mariadbServer", requiredMembers: ["mariadbServer"] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}/{groupName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "PrivateLinkResources_ListByServer",
      "PrivateLinkResources_Get",
    ]);
  });

  test("expandPath fills and encodes template parameters", () => {
    expect(expandPath("/a/{b}/c", { b: "x y" })).toBe("/a/x%20y/c");
    expect(expandPath("/a/{b}", {})).toBe("/a/{b}");
    expect(() => expandPath("/a/{b}", { b: "" })).toThrow("Missing required path parameter");
    expect(expandPath(LIST_TEMPLATE, PATH_PARAMS)).toBe(LIST_PATH);
  });
});

describe("OrchidClient", () => {
  test("listByServer hits the privateLinkResources collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleResource], nextLink: undefined }));
    const client = new OrchidClient({ fetch });
    const page = await client.listByServer(PATH_PARAMS);
    expect(page.value).toHaveLength(1);
    expect(page.value?.[0]?.name).toBe("plr");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get expands groupName and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResource));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const resource = await client.get({ ...PATH_PARAMS, groupName: "plr" });
    expect(resource.properties?.groupId).toBe("mariadbServer");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${LIST_PATH}/plr`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("supports custom base URL, api version and extra query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/", apiVersion: "2018-06-01" });
    await client.listByServer({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg-1",
      serverName: "srv",
      query: { $filter: "name eq 'plr'" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/arm/subscriptions/")).toBe(true);
    expect(url.pathname).toContain("/resourceGroups/rg-1/providers/");
    expect(url.searchParams.get("$filter")).toBe("name eq 'plr'");
  });

  test("listByServerAll follows nextLink across pages", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [sampleResource], nextLink: `${LIST_PATH}?api-version=2018-06-01&page=2` })
        : json({ value: [{ ...sampleResource, name: "plr2" }] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listByServerAll(PATH_PARAMS);
    expect(all.map((item) => item.name)).toEqual(["plr", "plr2"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.listByServer(PATH_PARAMS);
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ ...PATH_PARAMS, groupName: "plr" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listByServer(PATH_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByServer(PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByServer(PATH_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and invalid resource groups", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const valid = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => valid.listByServer({ ...PATH_PARAMS, resourceGroupName: "bad/name" })).toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listByServer(PATH_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}/{groupName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleResource] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_link_resources_list_by_server");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "";
    expect(text).toContain("\"name\":\"plr\"");
  });

  test("get tool handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_link_resources_get", PATH_PARAMS);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_link_resources_get", { ...PATH_PARAMS, groupName: "plr" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
