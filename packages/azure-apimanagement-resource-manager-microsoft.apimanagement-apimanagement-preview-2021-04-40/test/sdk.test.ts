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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-rg";
const SVC = "my-apim";
const NV = "my-named-value";
const ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/namedValues`;

const basePath = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC };
const entityPath = { ...basePath, namedValueId: NV };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const expected = [
      `GET ${ROOT}`,
      `HEAD ${ROOT}/{namedValueId}`,
      `GET ${ROOT}/{namedValueId}`,
      `PUT ${ROOT}/{namedValueId}`,
      `PATCH ${ROOT}/{namedValueId}`,
      `DELETE ${ROOT}/{namedValueId}`,
      `POST ${ROOT}/{namedValueId}/listValue`,
      `POST ${ROOT}/{namedValueId}/refreshSecret`,
    ].map((entry) => entry.replace(/\{subscriptionId\}/, SUB).replace(/\{resourceGroupName\}/, RG).replace(/\{serviceName\}/, SVC));
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`.replace(/\{subscriptionId\}/, SUB).replace(/\{resourceGroupName\}/, RG).replace(/\{serviceName\}/, SVC))).toEqual(expected);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(8);
  });
});

describe("OrchidClient", () => {
  test("listNamedValues forwards OData query params and api-version", async () => {
    const page = { value: [{ name: NV, properties: { displayName: "key" } }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listNamedValues({ ...basePath, $filter: "displayName eq 'key'", $top: 10, $skip: 5 });
    expect(result.status).toBe(200);
    expect(result.body).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ROOT);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'key'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEntityTag issues HEAD and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = createClient({ fetch });
    const result = await client.getEntityTag(entityPath);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/${NV}`);
    expect(result.headers.get("ETag")).toBe("W/\"abc\"");
  });

  test("get decodes the entity and escapes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NV, type: "Microsoft.ApiManagement/service/namedValues" }));
    const client = new OrchidClient({ fetch });
    const result = await client.get({ ...entityPath, namedValueId: "a/b c" });
    expect(result.body.name).toBe(NV);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/a%2Fb%20c`);
  });

  test("createOrUpdate sends a JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NV }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      ...entityPath,
      body: { properties: { displayName: "key", value: "secret" } },
      ifMatch: "*",
    });
    expect(result.status).toBe(201);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "key", value: "secret" } });
  });

  test("update sends PATCH with the required If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NV }));
    const client = new OrchidClient({ fetch });
    await client.update({ ...entityPath, body: { properties: { tags: ["a"] } }, ifMatch: "W/\"1\"" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"1\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { tags: ["a"] } });
  });

  test("delete resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({ ...entityPath, ifMatch: "*" });
    expect(result.status).toBe(204);
    expect(result.body).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listValue and refreshSecret POST to their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listValue") ? json({ value: "s3cret" }) : json({ name: NV })
    );
    const client = new OrchidClient({ fetch });
    const secret = await client.listValue(entityPath);
    expect(secret.body.value).toBe("s3cret");
    await client.refreshSecret(entityPath);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([`${ROOT}/${NV}/listValue`, `${ROOT}/${NV}/refreshSecret`]);
    expect(calls.every((c) => c.method === "POST")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listNamedValues(basePath)).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(entityPath).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(entityPath)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(entityPath)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(entityPath, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/anything")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const unsafe = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(unsafe.get(entityPath)).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((t) => t.operationId)).toEqual([
      "NamedValue_ListByService",
      "NamedValue_GetEntityTag",
      "NamedValue_Get",
      "NamedValue_CreateOrUpdate",
      "NamedValue_Update",
      "NamedValue_Delete",
      "NamedValue_ListValue",
      "NamedValue_RefreshSecret",
    ]);
  });

  test("named_value_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NV }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "named_value_get");
    if (!tool) {
      throw new Error("named_value_get tool missing");
    }
    const result = await tool.handler(entityPath);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200, body: { name: NV } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/${NV}`);
  });

  test("named_value_get_entity_tag returns the ETag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"9\"" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("named_value_get_entity_tag", entityPath);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: "W/\"9\"" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("named_value_update", { ...entityPath, body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("named_value_update", { ...entityPath, body: {}, ifMatch: "*" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
