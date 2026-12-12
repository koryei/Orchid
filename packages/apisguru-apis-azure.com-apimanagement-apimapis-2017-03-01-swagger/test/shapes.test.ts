import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_COLLECTION,
  API_CONTRACT,
  API_PARAMS,
  EXPORT_RESULT,
  LOGGER_CONTRACT,
  LOGGER_PARAMS,
  LOGGER_PATH,
  POLICY_CONTRACT,
  POLICY_XML,
  RELEASE_COLLECTION,
  RELEASE_PARAMS,
  RELEASE_PATH,
  SERVICE_PARAMS,
} from "./fixtures";
import { json, mockFetch, policyText } from "./helpers";

describe("Table-driven operation shapes", () => {
  test("put without If-Match sends no If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(RELEASE_COLLECTION.value?.[0]));
    const client = new OrchidClient({ fetch });
    await client.apiReleaseCreate(RELEASE_PARAMS, { properties: { notes: "n" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[0]?.url.pathname).toBe(RELEASE_PATH);
  });

  test("put with optional If-Match treats an options object as the fourth argument", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.apiCreateOrUpdate(API_PARAMS, { properties: { path: "echo" } }, undefined, {
      apiVersion: "2020-01-01",
    });
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("put without a body hits the logger association route", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.apiDiagnosticLoggerCreateOrUpdate(LOGGER_PARAMS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.url.pathname).toBe(LOGGER_PATH);
  });

  test("delete without If-Match sends no If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiDiagnosticLoggerDelete(LOGGER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[0]?.url.pathname).toBe(LOGGER_PATH);
  });

  test("policy put accepts a Policy Contract object and sends JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_CONTRACT, 200));
    const client = new OrchidClient({ fetch });
    await client.apiPolicyCreateOrUpdate({ ...API_PARAMS, policyId: "policy" }, POLICY_CONTRACT, "*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY_CONTRACT);
  });

  test("patch sends the body with If-Match and resolves undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.apiReleaseUpdate(RELEASE_PARAMS, { properties: { notes: "x" } }, "*")
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { notes: "x" } }));
  });

  test("an empty successful body resolves undefined for JSON responses", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiDiagnosticLoggerCreateOrUpdate(LOGGER_PARAMS)).resolves.toBeUndefined();
  });

  test("a per-call apiVersion override wins over the client default", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    const client = new OrchidClient({ fetch, apiVersion: "2017-03-01" });
    await client.apiGet(API_PARAMS, { apiVersion: "2019-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("empty list filters are omitted while zero paging values are kept", async () => {
    const { fetch, calls } = mockFetch(() => json(API_COLLECTION));
    const client = new OrchidClient({ fetch });
    await client.apiListByService(SERVICE_PARAMS, { filter: "", top: 0, skip: 0 });
    expect(calls[0]?.url.searchParams.get("$filter")).toBeNull();
    expect(calls[0]?.url.searchParams.get("$top")).toBe("0");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
  });

  test("a path parameter containing a slash is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    const client = new OrchidClient({ fetch });
    await expect(client.apiGet({ ...API_PARAMS, apiId: "a/b" })).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("an error body that is not JSON is surfaced verbatim", async () => {
    const { fetch } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.apiGet(API_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("boom");
    }
  });

  test("retry delays accept a Retry-After of zero", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 503, headers: { "Retry-After": "0" } }) : json(API_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.apiGet(API_PARAMS)).resolves.toEqual(API_CONTRACT);
    expect(calls).toHaveLength(2);
  });
});

describe("Generated MCP schemas", () => {
  test("each tool accepts only the fields its shape declares", () => {
    const tags = MCP_TOOLS.find((tool) => tool.name === "api_get_entity_tag");
    const deletes = MCP_TOOLS.find((tool) => tool.name === "api_delete");
    const lists = MCP_TOOLS.find((tool) => tool.name === "api_list_by_service");
    expect(tags?.inputSchema.safeParse({ ...API_PARAMS }).success).toBe(true);
    expect(tags?.inputSchema.safeParse({ ...API_PARAMS, ifMatch: "*" }).success).toBe(false);
    expect(deletes?.inputSchema.safeParse({ ...API_PARAMS, ifMatch: "*" }).success).toBe(true);
    expect(deletes?.inputSchema.safeParse({ ...API_PARAMS }).success).toBe(false);
    expect(lists?.inputSchema.safeParse({ ...SERVICE_PARAMS, top: 5 }).success).toBe(true);
    expect(lists?.inputSchema.safeParse({ ...SERVICE_PARAMS, top: 0 }).success).toBe(false);
  });

  test("a path parameter with a traversal sequence is rejected by the schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(API_CONTRACT)).fetch }));
    const result = await server.callTool("api_get", { ...API_PARAMS, apiId: "../other" });
    expect(result.isError).toBe(true);
  });

  test("the export tool forwards the accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_export_get", {
      ...API_PARAMS,
      accept: "application/vnd.sun.wadl.link+json",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.sun.wadl.link+json");
    expect(calls[0]?.url.searchParams.get("export")).toBe("true");
  });

  test("the policy get tool returns raw text", async () => {
    const { fetch } = mockFetch(() => policyText(POLICY_XML));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_policy_get", { ...API_PARAMS, policyId: "policy" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(POLICY_XML);
  });

  test("every tool name maps to a real SDK operation", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(API_CONTRACT)).fetch });
    const tools = createMcpTools(client);
    for (const tool of tools) {
      const method = (client as unknown as Record<string, unknown>)[
        tool.name.replace(/_(.)/g, (_m, c: string) => c.toUpperCase())
      ];
      expect(typeof method).toBe("function");
    }
    expect(tools.length).toBeGreaterThan(0);
  });
});

describe("Edge cases", () => {
  test("HEAD without an ETag header resolves an undefined etag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.apiGetEntityTag(API_PARAMS)).resolves.toEqual({ etag: undefined });
  });

  test("text responses are returned even when they look like JSON", async () => {
    const { fetch } = mockFetch(() => policyText('{"not":"json"}'));
    const client = new OrchidClient({ fetch });
    await expect(client.apiPolicyGet({ ...API_PARAMS, policyId: "policy" })).resolves.toBe('{"not":"json"}');
  });

  test("concurrent calls each resolve their own token", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => `token-${(issued += 1)}`,
    });
    const results = await Promise.all([client.apiGet(API_PARAMS), client.apiGet(API_PARAMS)]);
    expect(results).toHaveLength(2);
    expect(calls.map((call) => call.headers.get("Authorization")).sort()).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("a base URL with a trailing slash keeps a single separator", async () => {
    const { fetch, calls } = mockFetch(() => json(API_CONTRACT));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/prefix/" });
    await client.apiGet(API_PARAMS);
    expect(calls[0]?.url.pathname.startsWith("/prefix/subscriptions/")).toBe(true);
  });

  test("network failures are retried and then rethrown", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("network down");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.apiGet(API_PARAMS)).rejects.toThrow("network down");
    expect(attempts).toBe(2);
  });

  test("an already-aborted signal still rejects the call", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl: FetchLike = (_input, init) =>
      init?.signal?.aborted ? Promise.reject(new Error("aborted")) : Promise.resolve(json(API_CONTRACT));
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiGet(API_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});
