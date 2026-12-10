import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTRACT,
  LIST_RESULT,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SERVICE_PATH_TEMPLATE,
  VERSION_SET_ID,
  VERSION_SET_PARAMS,
  VERSION_SET_PATH,
  VERSION_SET_PATH_TEMPLATE,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_PATH_TEMPLATE}`,
      `DELETE ${VERSION_SET_PATH_TEMPLATE}`,
      `GET ${VERSION_SET_PATH_TEMPLATE}`,
      `HEAD ${VERSION_SET_PATH_TEMPLATE}`,
      `PATCH ${VERSION_SET_PATH_TEMPLATE}`,
      `PUT ${VERSION_SET_PATH_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("apiVersionSetListByService sends OData query parameters and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiVersionSetListByService(SERVICE_PARAMS, {
      filter: "displayName eq 'a'",
      top: 10,
      skip: 5,
    });
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(SERVICE_PATH);
    expect(call?.url.searchParams.get("$filter")).toBe("displayName eq 'a'");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("apiVersionSetGet returns the contract plus the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT, 200, { ETag: "AAAA" }));
    const client = createClient({ fetch });
    const result = await client.apiVersionSetGet(VERSION_SET_PARAMS);
    expect(result.properties?.displayName).toBe("Version Set 1");
    expect(result.etag).toBe("AAAA");
    expect(calls[0]?.url.pathname).toBe(VERSION_SET_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("apiVersionSetGetEntityTag uses HEAD and resolves the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "BBBB" } }));
    const client = new OrchidClient({ fetch });
    const etag = await client.apiVersionSetGetEntityTag(VERSION_SET_PARAMS);
    expect(etag).toBe("BBBB");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(VERSION_SET_PATH);
  });

  test("apiVersionSetCreateOrUpdate PUTs JSON and forwards If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT, 201, { ETag: "CCCC" }));
    const client = new OrchidClient({ fetch });
    const result = await client.apiVersionSetCreateOrUpdate(
      VERSION_SET_PARAMS,
      { properties: { displayName: "Version Set 1", versioningScheme: "Segment" } },
      "*"
    );
    expect(result.etag).toBe("CCCC");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Version Set 1", versioningScheme: "Segment" },
    });
  });

  test("apiVersionSetUpdate PATCHes and apiVersionSetDelete DELETEs with 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const updated = await client.apiVersionSetUpdate(
      VERSION_SET_PARAMS,
      { properties: { displayName: "renamed" } },
      "DDDD"
    );
    const deleted = await client.apiVersionSetDelete(VERSION_SET_PARAMS, "DDDD");
    expect(updated.status).toBe(204);
    expect(deleted.status).toBe(204);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("DDDD");
    expect(calls[1]?.headers.get("If-Match")).toBe("DDDD");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).resolves.toBeDefined();
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiVersionSetListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiVersionSetListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SERVICE_PATH_TEMPLATE, { ...SERVICE_PARAMS, serviceName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    const { fetch } = mockFetch(() => json(CONTRACT));
    const injecting = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(injecting.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toThrow("Invalid CRLF");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SERVICE_PATH_TEMPLATE, SERVICE_PARAMS)).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal and resolves async tokens lazily", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiVersionSetListByService(SERVICE_PARAMS, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );

    let refreshes = 0;
    const { fetch } = mockFetch(() => json(CONTRACT));
    const tokenClient = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await tokenClient.apiVersionSetGet(VERSION_SET_PARAMS);
    expect(refreshes).toBe(1);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_PATH_TEMPLATE}`,
      `GET ${VERSION_SET_PATH_TEMPLATE}`,
      `HEAD ${VERSION_SET_PATH_TEMPLATE}`,
      `PUT ${VERSION_SET_PATH_TEMPLATE}`,
      `PATCH ${VERSION_SET_PATH_TEMPLATE}`,
      `DELETE ${VERSION_SET_PATH_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_version_set_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_version_set_list_by_service");
    if (!tool) {
      throw new Error("api_version_set_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
  });

  test("api_version_set_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_version_set_get", {
      ...SERVICE_PARAMS,
      versionSetId: "vs#1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_version_set_get", VERSION_SET_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update, delete and entity tag handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "EEEE" } });
      }
      if (init?.method === "GET") {
        return json(CONTRACT, 200, { ETag: "EEEE" });
      }
      return new Response(null, { status: 204 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("api_version_set_create_or_update", {
      ...VERSION_SET_PARAMS,
      properties: { displayName: "Version Set 1", versioningScheme: "Segment" },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("api_version_set_update", {
      ...VERSION_SET_PARAMS,
      ifMatch: "EEEE",
      properties: { displayName: "renamed" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("api_version_set_delete", { ...VERSION_SET_PARAMS, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    const tag = await server.callTool("api_version_set_get_entity_tag", VERSION_SET_PARAMS);
    expect(tag.content[0]?.text).toBe("EEEE");
    const got = await server.callTool("api_version_set_get", VERSION_SET_PARAMS);
    expect(JSON.parse(got.content[0]?.text ?? "{}").name).toBe(VERSION_SET_ID);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE", "HEAD", "GET"]);
    expect(calls[0]?.url.pathname).toBe(VERSION_SET_PATH);
    expect(calls[1]?.headers.get("If-Match")).toBe("EEEE");
  });

  test("delete handler requires If-Match and unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CONTRACT)).fetch }));
    const missing = await server.callTool("api_version_set_delete", VERSION_SET_PARAMS);
    expect(missing.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
