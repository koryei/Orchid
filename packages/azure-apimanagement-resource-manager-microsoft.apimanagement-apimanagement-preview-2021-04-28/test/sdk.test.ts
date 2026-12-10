import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TAGS_PATH}`,
      `HEAD ${TAG_PATH}`,
      `GET ${TAG_PATH}`,
      `PUT ${TAG_PATH}`,
      `PATCH ${TAG_PATH}`,
      `DELETE ${TAG_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tagListByService builds the ARM path with api-version and paging params", async () => {
    const payload = { value: [{ name: "tag1", properties: { displayName: "Tag 1" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-abc" });
    const result = await client.tagListByService({
      resourceGroupName: "rg one",
      serviceName: "apim",
      filter: "name eq 'tag1'",
      top: 10,
      skip: 5,
      scope: "apis",
    });
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/apim/tags"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tag1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("scope")).toBe("apis");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("tagGetEntityState uses HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-42"' } })
    );
    const client = createClient({ fetch, subscriptionId: "sub-2" });
    const etag = await client.tagGetEntityState({
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
    });
    expect(etag).toBe('"etag-42"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tags/t1")).toBe(true);
  });

  test("tagGet decodes the tag contract", async () => {
    const tag = { name: "t1", properties: { displayName: "Tag One" } };
    const { fetch, calls } = mockFetch(() => json(tag));
    const client = new OrchidClient({ fetch, subscriptionId: "s" });
    const result = await client.tagGet({ resourceGroupName: "rg", serviceName: "svc", tagId: "t1" });
    expect(result.properties?.displayName).toBe("Tag One");
    expect(calls[0]?.method).toBe("GET");
  });

  test("tagCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "t1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "s" });
    await client.tagCreateOrUpdate({
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
      ifMatch: "*",
      body: { properties: { displayName: "New Tag" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "New Tag" } });
  });

  test("tagUpdate uses PATCH and tagDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "t1" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "s" });
    await client.tagUpdate({
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
      body: { properties: { displayName: "Updated" } },
    });
    await client.tagDelete({ resourceGroupName: "rg", serviceName: "svc", tagId: "t1" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.tagListByService({ resourceGroupName: "rg", serviceName: "svc" })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "s", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .tagGet({ resourceGroupName: "rg", serviceName: "svc", tagId: "t1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "s", maxRetries: 3 });
    await expect(
      client.tagListByService({ resourceGroupName: "rg", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    await expect(
      client.tagGet({ resourceGroupName: "rg", serviceName: "svc", tagId: "t1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "s", maxRetries: 0 });
    await expect(
      client.tagGet({
        resourceGroupName: "rg",
        serviceName: "svc",
        tagId: "t1",
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tags")).toThrow("Unsupported protocol");
    const plain = new OrchidClient({ subscriptionId: "s" });
    return expect(
      plain.tagGet({ resourceGroupName: "rg", serviceName: "svc", tagId: "" })
    ).rejects.toThrow("Missing path parameter: tagId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "s", headers: { "X-Bad": "a\r\nb" } });
    await expect(
      client.tagListByService({ resourceGroupName: "rg", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TAGS_PATH}`,
      `HEAD ${TAG_PATH}`,
      `GET ${TAG_PATH}`,
      `PUT ${TAG_PATH}`,
      `PATCH ${TAG_PATH}`,
      `DELETE ${TAG_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "t1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "s" }));
    const tool = tools.find((entry) => entry.name === "tag_list_by_service");
    if (!tool) {
      throw new Error("tag_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", serviceName: "svc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"t1"}]}');
  });

  test("write and delete handlers validate input and execute", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ name: "t1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "s" }));
    const created = await server.callTool("tag_create_or_update", {
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
      displayName: "Tag One",
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("tag_update", {
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
      displayName: "Tag One",
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("tag_delete", {
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted t1");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("handlers report validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "s" }));
    const invalid = await server.callTool("tag_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_get", {
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tag_get_entity_state returns the ETag and unknown tools error", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"v1"' } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "s" }));
    const state = await server.callTool("tag_get_entity_state", {
      resourceGroupName: "rg",
      serviceName: "svc",
      tagId: "t1",
    });
    expect(state.content[0]?.text).toBe('"v1"');
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
