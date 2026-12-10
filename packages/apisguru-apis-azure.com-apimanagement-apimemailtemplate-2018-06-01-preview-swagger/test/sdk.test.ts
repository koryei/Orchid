import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const TEMPLATES =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/templates";
const TEMPLATE = `${TEMPLATES}/newIssueNotificationMessage`;
const TEMPLATES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const TEMPLATE_TEMPLATE = `${TEMPLATES_TEMPLATE}/{templateName}`;

const SAMPLE_TEMPLATE = {
  id: TEMPLATE,
  name: "newIssueNotificationMessage",
  type: "Microsoft.ApiManagement/service/templates",
  properties: {
    body: "<!DOCTYPE html >\r\n<html>\r\n  <head />\r\n</html>",
    description: "This email is sent to developers after they create a new topic.",
    isDefault: true,
    parameters: [
      { name: "DevFirstName", title: "Developer first name" },
      { name: "OrganizationName", title: "Organization name" },
    ],
    subject: "Your request $IssueName was received",
    title: "New issue received",
  },
};

const SAMPLE_PAGE = { nextLink: "", value: [SAMPLE_TEMPLATE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATES_TEMPLATE}`,
      `DELETE ${TEMPLATE_TEMPLATE}`,
      `GET ${TEMPLATE_TEMPLATE}`,
      `HEAD ${TEMPLATE_TEMPLATE}`,
      `PATCH ${TEMPLATE_TEMPLATE}`,
      `PUT ${TEMPLATE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "EmailTemplate_ListByService",
      "EmailTemplate_Delete",
      "EmailTemplate_Get",
      "EmailTemplate_GetEntityTag",
      "EmailTemplate_Update",
      "EmailTemplate_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("emailTemplateListByService decodes the page and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.emailTemplateListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TEMPLATES);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("emailTemplateListByService forwards $top and $skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.emailTemplateListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      top: 10,
      skip: 5,
      apiVersion: "2018-06-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("emailTemplateGet returns the entity and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TEMPLATE, 200, { ETag: "etag-1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "s/1" });
    const template = await client.emailTemplateGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      templateName: "newIssueNotificationMessage",
    });
    expect(template).toEqual(SAMPLE_TEMPLATE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/templates/newIssueNotificationMessage")).toBe(true);
  });

  test("emailTemplateGetEntityTag issues HEAD and reads the ETag header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"etag-42\"" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const etag = await client.emailTemplateGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "svc",
      templateName: "newIssueNotificationMessage",
    });
    expect(etag).toBe('W/"etag-42"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("emailTemplateUpdate sends a PATCH body and returns the status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const status = await client.emailTemplateUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      templateName: "applicationApprovedNotificationMessage",
      body: { properties: { subject: "New subject" } },
    });
    expect(status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { subject: "New subject" } });
  });

  test("emailTemplateCreateOrUpdate sends the body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TEMPLATE, 201, { ETag: "etag-new" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.emailTemplateCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "svc",
      templateName: "newIssueNotificationMessage",
      ifMatch: "*",
      body: { properties: { subject: "Hello", body: "<html />" } },
    });
    expect(created).toEqual(SAMPLE_TEMPLATE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { subject: "Hello", body: "<html />" },
    });
  });

  test("emailTemplateDelete returns the status code and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const status = await client.emailTemplateDelete({
      resourceGroupName: "rg1",
      serviceName: "svc",
      templateName: "newIssueNotificationMessage",
      ifMatch: "*",
    });
    expect(status).toBe(204);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.emailTemplateListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .emailTemplateGet({ resourceGroupName: "rg1", serviceName: "svc", templateName: "t1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.emailTemplateGet({ resourceGroupName: "rg1", serviceName: "svc", templateName: "t1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.emailTemplateListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.emailTemplateListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/templates")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.emailTemplateListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      client.resolvePath(TEMPLATE_TEMPLATE, {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        serviceName: "svc",
        templateName: "",
      })
    ).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES_TEMPLATE}`,
      `GET ${TEMPLATE_TEMPLATE}`,
      `HEAD ${TEMPLATE_TEMPLATE}`,
      `PATCH ${TEMPLATE_TEMPLATE}`,
      `PUT ${TEMPLATE_TEMPLATE}`,
      `DELETE ${TEMPLATE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("email_template_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "email_template_list_by_service");
    if (!tool) {
      throw new Error("email_template_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("get, head, patch, put and delete handlers run through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-7" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 200 });
      }
      return json(SAMPLE_TEMPLATE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const base = {
      resourceGroupName: "rg1",
      serviceName: "svc",
      templateName: "newIssueNotificationMessage",
    };

    const got = await server.callTool("email_template_get", base);
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(SAMPLE_TEMPLATE);

    const tag = await server.callTool("email_template_get_entity_tag", base);
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ etag: "etag-7" });

    const patched = await server.callTool("email_template_update", {
      ...base,
      body: { properties: { subject: "Updated" } },
    });
    expect(JSON.parse(patched.content[0]?.text ?? "{}")).toEqual({ status: 200 });

    const put = await server.callTool("email_template_create_or_update", {
      ...base,
      ifMatch: "*",
      body: { properties: { subject: "Hello", body: "<html />" } },
    });
    expect(put.isError).toBeUndefined();
    expect(JSON.parse(put.content[0]?.text ?? "{}")).toEqual(SAMPLE_TEMPLATE);

    const del = await server.callTool("email_template_delete", { ...base, ifMatch: "*" });
    expect(JSON.parse(del.content[0]?.text ?? "{}")).toEqual({ status: 200 });

    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD", "PATCH", "PUT", "DELETE"]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("email_template_get", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("email_template_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      templateName: "newIssueNotificationMessage",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
