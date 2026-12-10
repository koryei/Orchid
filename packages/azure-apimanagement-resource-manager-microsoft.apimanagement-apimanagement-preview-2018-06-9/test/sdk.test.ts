import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  TEMPLATE_PATH,
  TEMPLATES_PATH,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;
const TEMPLATE = { ...SERVICE, templateName: "newIssueNotificationMessage" } as const;
const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;
const TEMPLATE_URL_PATH = `${SERVICE_BASE}/templates/newIssueNotificationMessage`;

const TEMPLATE_CONTRACT = {
  id: `${SERVICE_BASE}/templates/newIssueNotificationMessage`,
  name: "newIssueNotificationMessage",
  type: "Microsoft.ApiManagement/service/templates",
  properties: {
    subject: "Your request received",
    body: "<html><body>Hello</body></html>",
    title: "New issue notification",
    description: "New issue notification template",
    isDefault: false,
    parameters: [{ name: "MessageTitle", title: "Message Title", description: "Title of the message" }],
  },
};

const TEMPLATE_COLLECTION = { count: 1, value: [TEMPLATE_CONTRACT] };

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
      `GET ${TEMPLATES_PATH}`,
      `HEAD ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}`,
      `PUT ${TEMPLATE_PATH}`,
      `PATCH ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_PATH}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("emailTemplateListByService forwards filter, top and skip with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.emailTemplateListByService({
      ...SERVICE,
      filter: "name eq 'newIssueNotificationMessage'",
      top: 5,
      skip: 0,
    });
    expect(result).toEqual(TEMPLATE_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_BASE}/templates`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'newIssueNotificationMessage'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("emailTemplateGet interpolates the template name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE_CONTRACT));
    const client = new OrchidClient({ fetch });
    const result = await client.emailTemplateGet(TEMPLATE);
    expect(result.name).toBe("newIssueNotificationMessage");
    expect(calls[0]?.url.pathname).toBe(TEMPLATE_URL_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("emailTemplateGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    await expect(client.emailTemplateGetEntityTag(TEMPLATE)).resolves.toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("emailTemplateCreateOrUpdate sends a JSON PUT body with an If-Match precondition", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE_CONTRACT, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { subject: "Updated", body: "<p>x</p>" } };
    const result = await client.emailTemplateCreateOrUpdate({ ...TEMPLATE, body, ifMatch: '"abc"' });
    expect(result.id).toBe(TEMPLATE_CONTRACT.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"abc"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("emailTemplateUpdate issues a PATCH and emailTemplateDelete sends If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.emailTemplateUpdate({ ...TEMPLATE, body: { properties: { title: "t" } } })).resolves.toBeUndefined();
    await expect(client.emailTemplateDelete({ ...TEMPLATE, ifMatch: '"etag-9"' })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe('"etag-9"');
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
      call === 1 ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" }) : json(TEMPLATE_CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.emailTemplateGet(TEMPLATE)).resolves.toEqual(TEMPLATE_CONTRACT);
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
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.emailTemplateGet(TEMPLATE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.emailTemplateListByService(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATE_PATH, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATE_PATH, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES_PATH)).toThrow(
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
    await expect(client.emailTemplateListByService(SERVICE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES_PATH}`,
      `HEAD ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}`,
      `PUT ${TEMPLATE_PATH}`,
      `PATCH ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_PATH}`,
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
    const invalid = await server.callTool("email_template_get", { ...TEMPLATE, templateName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("email_template_get", TEMPLATE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, get_entity_tag, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      if (init?.method === "PATCH" || init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(TEMPLATE_CONTRACT);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("email_template_create_or_update", {
      ...TEMPLATE,
      body: { properties: { subject: "s" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("newIssueNotificationMessage");
    const entityTag = await server.callTool("email_template_get_entity_tag", TEMPLATE);
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const updated = await server.callTool("email_template_update", { ...TEMPLATE, body: { properties: { title: "t" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("email_template_delete", { ...TEMPLATE, ifMatch: '"etag-1"' });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
