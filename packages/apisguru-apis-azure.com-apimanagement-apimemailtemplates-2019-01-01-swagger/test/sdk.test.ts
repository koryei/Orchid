import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EMAIL_TEMPLATE_NAMES,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EmailTemplateCollection,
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const TEMPLATE = "newIssueNotificationMessage";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const ITEM_PATH = `${COLLECTION_PATH}/{templateName}`;

const PAGE: EmailTemplateCollection = {
  value: [
    {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/templates/NewIssueNotificationMessage`,
      name: "NewIssueNotificationMessage",
      type: "Microsoft.ApiManagement/service/templates",
      properties: {
        subject: "Your request $IssueName was received",
        body: "<!DOCTYPE html >\n<html>\n  <head />\n</html>",
        title: "New issue received",
        description: "Sent to developers after they create a new topic on the Issues page.",
        isDefault: true,
        parameters: [{ name: "IssueId", title: "Issue id" }],
      },
    },
  ],
  nextLink: "",
};

const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const templateBase = { ...base, templateName: TEMPLATE } as const;
const updateParameters = { properties: { subject: "New subject", body: "<html />" } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `DELETE ${ITEM_PATH}`,
      `GET ${ITEM_PATH}`,
      `HEAD ${ITEM_PATH}`,
      `PATCH ${ITEM_PATH}`,
      `PUT ${ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "EmailTemplate_ListByService",
      "EmailTemplate_Delete",
      "EmailTemplate_Get",
      "EmailTemplate_GetEntityTag",
      "EmailTemplate_Update",
      "EmailTemplate_CreateOrUpdate",
    ]);
  });

  test("exposes the full template name enumeration", () => {
    expect(EMAIL_TEMPLATE_NAMES).toHaveLength(14);
    expect(EMAIL_TEMPLATE_NAMES).toContain("newIssueNotificationMessage");
  });
});

describe("OrchidClient", () => {
  test("listEmailTemplates hits the templates collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listEmailTemplates(base);
    expect(result.value?.[0]?.name).toBe("NewIssueNotificationMessage");
    expect(result.value?.[0]?.properties?.isDefault).toBe(true);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/templates`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listEmailTemplates({ ...base, filter: "name eq 'newIssueNotificationMessage'", top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'newIssueNotificationMessage'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listEmailTemplates(base, { apiVersion: "2020-06-01-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("getEmailTemplate returns the payload and the ETag header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "NewIssueNotificationMessage", properties: { subject: "s", body: "b" } }, 200, {
        ETag: 'AAAAAAAABCD=',
      })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getEmailTemplate(templateBase);
    expect(result.status).toBe(200);
    expect(result.etag).toBe("AAAAAAAABCD=");
    expect(result.data.properties?.body).toBe("b");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEmailTemplateEntityTag issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: 'AAAAAAAABCD=' } })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.getEmailTemplateEntityTag(templateBase);
    expect(tag.etag).toBe("AAAAAAAABCD=");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/templates/${TEMPLATE}`)).toBe(true);
  });

  test("deleteEmailTemplate sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deleteEmailTemplate({ ...templateBase, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("updateEmailTemplate PATCHes the template body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.updateEmailTemplate({ ...templateBase, ifMatch: 'W/"1"', parameters: updateParameters });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('W/"1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(updateParameters);
  });

  test("createOrUpdateEmailTemplate PUTs without If-Match when creating", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "NewIssueNotificationMessage", properties: { subject: "s", body: "b" } }, 201)
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateEmailTemplate({ ...templateBase, parameters: updateParameters });
    expect(created?.name).toBe("NewIssueNotificationMessage");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listEmailTemplates(base);
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listEmailTemplates(base).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listEmailTemplates(base)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listEmailTemplates(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listEmailTemplates({ ...base, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listEmailTemplates({ ...base, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects template names outside the OpenAPI enumeration", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getEmailTemplate({ ...base, templateName: "unknownTemplate" as typeof TEMPLATE })
    ).rejects.toThrow("Invalid templateName");
  });

  test("rejects out-of-range paging values", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listEmailTemplates({ ...base, top: 0 })).rejects.toThrow("Invalid $top");
    await expect(client.listEmailTemplates({ ...base, skip: -1 })).rejects.toThrow("Invalid $skip");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listEmailTemplates(base)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listEmailTemplates(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "email_template_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...base, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the template and its ETag", async () => {
    const { fetch } = mockFetch(() =>
      json({ name: "NewIssueNotificationMessage", properties: { subject: "s", body: "b" } }, 200, {
        ETag: "etag-42",
      })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_get", templateBase);
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.etag).toBe("etag-42");
    expect(payload.value.properties.subject).toBe("s");
  });

  test("create-or-update tool handler sends the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "NewIssueNotificationMessage" }, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_create_or_update", {
      ...templateBase,
      parameters: updateParameters,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(updateParameters);
  });

  test("delete tool handler reports the deleted template", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_delete", { ...templateBase, ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      templateName: TEMPLATE,
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("email_template_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("email_template_get", templateBase);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
