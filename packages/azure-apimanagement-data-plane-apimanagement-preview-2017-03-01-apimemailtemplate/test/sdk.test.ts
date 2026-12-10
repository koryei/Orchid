import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  TEMPLATE_NAMES,
  createClient,
  type EmailTemplateCollection,
  type EmailTemplateContract,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://apimservice1.management.azure-api.net";
const TEMPLATE_NAME = "newIssueNotificationMessage";
const COLLECTION = "/templates";
const ENTITY_TEMPLATE = `${COLLECTION}/{templateName}`;
const ENTITY = `${COLLECTION}/${TEMPLATE_NAME}`;

const TEMPLATE: EmailTemplateContract = {
  id: `/templates/${TEMPLATE_NAME}`,
  subject: "Your request was received",
  body: "<html><body>Hello</body></html>",
  title: "New issue received",
  description: "Sent to developers after they create a new issue.",
  isDefault: true,
  parameters: [{ name: "IssueId", title: "Issue id" }],
};

const PAGE: EmailTemplateCollection = { value: [TEMPLATE], count: 1, nextLink: "" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        `GET ${COLLECTION}`,
        `GET ${ENTITY_TEMPLATE}`,
        `PUT ${ENTITY_TEMPLATE}`,
        `PATCH ${ENTITY_TEMPLATE}`,
        `DELETE ${ENTITY_TEMPLATE}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId).sort()).toEqual(
      [
        "EmailTemplate_List",
        "EmailTemplate_Get",
        "EmailTemplate_CreateOrUpdate",
        "EmailTemplate_Update",
        "EmailTemplate_Delete",
      ].sort()
    );
  });

  test("exposes the template name enum from the OpenAPI document", () => {
    expect(TEMPLATE_NAMES).toContain("newIssueNotificationMessage");
    expect(TEMPLATE_NAMES).toHaveLength(14);
  });
});

describe("OrchidClient", () => {
  test("list hits the templates collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, baseUrl: BASE, accessToken: "token-1" });
    const result = await client.list();
    expect(result.value?.[0]?.subject).toBe("Your request was received");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(new URL(BASE).origin);
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: BASE });
    await client.list({ filter: "startswith(id, 'new')", top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("startswith(id, 'new')");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get retrieves a single email template", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.get({ templateName: TEMPLATE_NAME });
    expect(result.title).toBe("New issue received");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ENTITY);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends PUT with body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE, 201));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const created = await client.createOrUpdate({
      templateName: TEMPLATE_NAME,
      body: { subject: "new", body: "<html/>" },
    });
    expect(created.id).toBe(`/templates/${TEMPLATE_NAME}`);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ subject: "new", body: "<html/>" });

    const second = mockFetch(() => json(TEMPLATE));
    const withEtag = new OrchidClient({ fetch: second.fetch, baseUrl: BASE });
    await withEtag.createOrUpdate({
      templateName: TEMPLATE_NAME,
      ifMatch: "etag-1",
      body: { subject: "new" },
    });
    expect(second.calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("update sends PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.update({ templateName: TEMPLATE_NAME, body: { subject: "updated" } });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ subject: "updated" });
  });

  test("delete sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await client.delete({ templateName: TEMPLATE_NAME, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.list();
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ templateName: TEMPLATE_NAME }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 3 });
    await expect(client.get({ templateName: TEMPLATE_NAME })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 0 });
    await expect(client.list()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unknown template names and path traversal", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE });
    await expect(client.get({ templateName: "../../x" })).rejects.toThrow("Invalid templateName");
    await expect(client.get({ templateName: "notATemplate" })).rejects.toThrow("Invalid templateName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      baseUrl: BASE,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.list()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE, maxRetries: 0 });
    await expect(client.list({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/templates")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("rejects unknown template names in the Zod enum", () => {
    const get = MCP_TOOLS.find((tool) => tool.operationId === "EmailTemplate_Get");
    if (!get) {
      throw new Error("get tool missing");
    }
    expect(get.inputSchema.safeParse({ templateName: "notATemplate" }).success).toBe(false);
    expect(get.inputSchema.safeParse({ templateName: TEMPLATE_NAME }).success).toBe(true);
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "email_template_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(TEMPLATE));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const result = await server.callTool("email_template_get", { templateName: TEMPLATE_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").title).toBe("New issue received");
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const missing = await server.callTool("email_template_delete", { templateName: TEMPLATE_NAME });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("email_template_delete", { templateName: TEMPLATE_NAME, ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TEMPLATE, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const created = await server.callTool("email_template_create_or_update", {
      templateName: TEMPLATE_NAME,
      body: { subject: "created" },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("email_template_update", {
      templateName: TEMPLATE_NAME,
      body: { subject: "updated" },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ subject: "updated" });
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const failure = await server.callTool("email_template_get", { templateName: TEMPLATE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
