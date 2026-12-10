import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  SERVICE,
  SUB_ID,
  TEMPLATE,
  TEMPLATE_COLLECTION,
  TEMPLATE_PARAMS,
  TEMPLATE_PATH,
  TEMPLATES,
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
    calls.push({
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.list}`,
      `HEAD ${TEMPLATES.item}`,
      `GET ${TEMPLATES.item}`,
      `PUT ${TEMPLATES.item}`,
      `PATCH ${TEMPLATES.item}`,
      `DELETE ${TEMPLATES.item}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("emailTemplateListByService hits the templates path with api-version and OData paging", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.emailTemplateListByService({
      ...SERVICE,
      $filter: "startswith(name,'account')",
      $top: 10,
      $skip: 0,
    });
    expect(result).toEqual(TEMPLATE_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/templates`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("startswith(name,'account')");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("emailTemplateGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.emailTemplateGet(TEMPLATE_PARAMS);
    expect(result).toEqual(TEMPLATE);
    expect(calls[0]?.url.pathname).toBe(TEMPLATE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("emailTemplateGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.emailTemplateGetEntityTag(TEMPLATE_PARAMS);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(TEMPLATE_PATH);
  });

  test("emailTemplateCreateOrUpdate sends a JSON PUT body and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE, 201));
    const client = new OrchidClient({ fetch });
    const payload = { properties: { subject: "Hello", body: "<p>Hello</p>" } };
    const result = await client.emailTemplateCreateOrUpdate({
      ...TEMPLATE_PARAMS,
      body: payload,
      ifMatch: '"etag-1"',
    });
    expect(result.name).toBe(TEMPLATE.name);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("emailTemplateUpdate sends PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE));
    const client = new OrchidClient({ fetch });
    const result = await client.emailTemplateUpdate({
      ...TEMPLATE_PARAMS,
      body: { properties: { title: "Updated" } },
      ifMatch: '"etag-2"',
    });
    expect(result.properties?.title).toBe(TEMPLATE.properties?.title);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { title: "Updated" } });
  });

  test("emailTemplateDelete returns void for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.emailTemplateDelete({ ...TEMPLATE_PARAMS, ifMatch: '"etag-3"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-3"');
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE_COLLECTION));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.emailTemplateListByService(SERVICE);
    await client.emailTemplateListByService(SERVICE);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(TEMPLATE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.emailTemplateGet(TEMPLATE_PARAMS)).resolves.toEqual(TEMPLATE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.emailTemplateListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.emailTemplateGet(TEMPLATE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.emailTemplateListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.item, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.item, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.list)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(TEMPLATE_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.emailTemplateListByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.emailTemplateListByService(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("createClient is a thin factory over OrchidClient", () => {
    const client = createClient({ baseUrl: "https://management.azure.com", apiVersion: "2021-04-01-preview" });
    expect(client).toBeInstanceOf(OrchidClient);
    expect(
      client.buildUrl(TEMPLATES.list, {
        subscriptionId: "s",
        resourceGroupName: "r",
        serviceName: "a",
      }).pathname
    ).toBe("/subscriptions/s/resourceGroups/r/providers/Microsoft.ApiManagement/service/a/templates");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.list}`,
      `HEAD ${TEMPLATES.item}`,
      `GET ${TEMPLATES.item}`,
      `PUT ${TEMPLATES.item}`,
      `PATCH ${TEMPLATES.item}`,
      `DELETE ${TEMPLATES.item}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("email_template_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TEMPLATE_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "email_template_list_by_service");
    if (!tool) {
      throw new Error("email_template_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TEMPLATE_COLLECTION));
  });

  test("email_template_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("email_template_get", { ...TEMPLATE_PARAMS, templateName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("email_template_get", TEMPLATE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, get_entity_tag, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      return json(TEMPLATE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("email_template_create_or_update", {
      ...TEMPLATE_PARAMS,
      body: { properties: { subject: "Hi" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("accountClosedDeveloper");
    const entityTag = await server.callTool("email_template_get_entity_tag", TEMPLATE_PARAMS);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const updated = await server.callTool("email_template_update", {
      ...TEMPLATE_PARAMS,
      body: { properties: { title: "New" } },
      ifMatch: '"etag-1"',
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("email_template_delete", { ...TEMPLATE_PARAMS, ifMatch: '"etag-1"' });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
