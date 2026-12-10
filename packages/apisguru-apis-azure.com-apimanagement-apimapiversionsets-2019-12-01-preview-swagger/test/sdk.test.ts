import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONTRACT,
  CREATE_BODY,
  LIST,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SERVICE_TEMPLATE,
  SUB_ID,
  UPDATE_BODY,
  VERSION_SET_PARAMS,
  VERSION_SET_PATH,
  VERSION_SET_TEMPLATE,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `DELETE ${VERSION_SET_TEMPLATE}`,
      `GET ${VERSION_SET_TEMPLATE}`,
      `HEAD ${VERSION_SET_TEMPLATE}`,
      `PATCH ${VERSION_SET_TEMPLATE}`,
      `PUT ${VERSION_SET_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("apiVersionSetListByService forwards OData query options and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiVersionSetListByService(SERVICE_PARAMS, {
      top: 5,
      skip: 1,
      filter: "name eq 'vs1'",
    });
    expect(result.value?.length).toBe(2);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(SERVICE_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("5");
    expect(call?.url.searchParams.get("$skip")).toBe("1");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'vs1'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("apiVersionSetGet interpolates the path and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.apiVersionSetGet(VERSION_SET_PARAMS);
    expect(result.properties?.displayName).toBe("Version Set 1");
    expect(calls[0]?.url.pathname).toBe(VERSION_SET_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("apiVersionSetGetEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.apiVersionSetGetEntityTag(VERSION_SET_PARAMS);
    expect(result.etag).toBe('"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(VERSION_SET_PATH);
  });

  test("apiVersionSetCreateOrUpdate sends a PUT body with If-Match and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.apiVersionSetCreateOrUpdate({
      ...VERSION_SET_PARAMS,
      ifMatch: "*",
      body: CREATE_BODY,
    });
    expect(result.name).toBe("vs1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("apiVersionSetUpdate sends a PATCH body and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.apiVersionSetUpdate({ ...VERSION_SET_PARAMS, ifMatch: '"etag-1"', body: UPDATE_BODY })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("apiVersionSetDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.apiVersionSetDelete({ ...VERSION_SET_PARAMS, ifMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" }) : json(CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).resolves.toEqual(CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiVersionSetListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing parameters in path templates", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(SERVICE_TEMPLATE, {
        subscriptionId: "../other",
        resourceGroupName: "rg",
        serviceName: "svc",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(VERSION_SET_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SERVICE_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.apiVersionSetGet(VERSION_SET_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.apiVersionSetGet(VERSION_SET_PARAMS)).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `DELETE ${VERSION_SET_TEMPLATE}`,
      `GET ${VERSION_SET_TEMPLATE}`,
      `HEAD ${VERSION_SET_TEMPLATE}`,
      `PATCH ${VERSION_SET_TEMPLATE}`,
      `PUT ${VERSION_SET_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_version_set_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "api_version_set_list_by_service"
    );
    if (!tool) {
      throw new Error("api_version_set_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, top: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(2);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
  });

  test("api_version_set_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_version_set_get", {
      ...VERSION_SET_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_version_set_get", VERSION_SET_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update, head and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "PUT") return json(CONTRACT, 201);
      if (init?.method === "HEAD") return new Response(null, { status: 200, headers: { ETag: '"e"' } });
      return new Response(null, { status: 204 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("api_version_set_create_or_update", {
      ...VERSION_SET_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("vs1");
    const head = await server.callTool("api_version_set_get_entity_tag", VERSION_SET_PARAMS);
    expect(JSON.parse(head.content[0]?.text ?? "{}").etag).toBe('"e"');
    const updated = await server.callTool("api_version_set_update", {
      ...VERSION_SET_PARAMS,
      ifMatch: "*",
      body: UPDATE_BODY,
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("api_version_set_delete", {
      ...VERSION_SET_PARAMS,
      ifMatch: "*",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
