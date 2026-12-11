import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  ifMatch: string | null;
  contentType: string | null;
  body: string | null;
}

const recorded: Recorded[] = [];
let flakyHits = 0;
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";

const TEMPLATES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const TEMPLATE_TEMPLATE = `${TEMPLATES_TEMPLATE}/{templateName}`;
const TEMPLATES =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/templates";
const TEMPLATE = `${TEMPLATES}/newIssueNotificationMessage`;

const SAMPLE_TEMPLATE = {
  id: TEMPLATE,
  name: "newIssueNotificationMessage",
  type: "Microsoft.ApiManagement/service/templates",
  properties: {
    subject: "Your request $IssueName was received",
    body: "<!DOCTYPE html ><html><body>Hello $DevFirstName</body></html>",
    title: "New issue received",
    description: "Sent to developers after they create a new topic.",
    isDefault: true,
    parameters: [
      { name: "DevFirstName", title: "Developer first name" },
      { name: "IssueId", title: "Issue id" },
    ],
  },
};

const SAMPLE_PAGE = { nextLink: "", value: [SAMPLE_TEMPLATE] };

const UPDATE_BODY = {
  properties: {
    subject: "Your request $IssueName was received",
    body: "<!DOCTYPE html ><html><body>Updated</body></html>",
    title: "New issue received",
    parameters: [{ name: "DevFirstName", title: "Developer first name" }],
  },
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
  recorded.push({
    method: request.method,
    path: url.pathname,
    search: url.search,
    ifMatch: request.headers.get("If-Match"),
    contentType: request.headers.get("Content-Type"),
    body,
  });

  const segments = url.pathname.split("/");
  const index = segments.indexOf("templates");
  if (index < 0) {
    return json({ error: { code: "NotFound" } }, 404);
  }
  if (index === segments.length - 1) {
    if (request.method === "GET") {
      return json(SAMPLE_PAGE);
    }
    return json({ error: { code: "MethodNotAllowed" } }, 405);
  }

  const templateName = segments[index + 1] ?? "";
  if (templateName === "missing") {
    return json({ error: { code: "NotFound", message: "template not found" } }, 404);
  }
  if (templateName === "flaky") {
    flakyHits += 1;
    if (flakyHits === 1) {
      return json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
    }
    return json(SAMPLE_TEMPLATE);
  }

  switch (request.method) {
    case "HEAD":
      return new Response(null, { status: 200, headers: { ETag: 'W/"etag-42"' } });
    case "GET":
      return json(SAMPLE_TEMPLATE);
    case "PUT":
      return json(SAMPLE_TEMPLATE, 201, { ETag: "etag-new" });
    case "PATCH":
      return json(SAMPLE_TEMPLATE, 200, { ETag: "etag-patched" });
    case "DELETE":
      return new Response(null, { status: 200 });
    default:
      return json({ error: { code: "MethodNotAllowed" } }, 405);
  }
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) => handle(request),
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function newClient(maxRetries = 0): OrchidClient {
  return new OrchidClient({ baseUrl, subscriptionId: "subid", accessToken: "token-abc", maxRetries });
}

function lastCall(): Recorded {
  const call = recorded[recorded.length - 1];
  if (!call) {
    throw new Error("no request recorded");
  }
  return call;
}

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

describe("OrchidClient against a live mock server", () => {
  test("emailTemplateListByService forwards $filter, $top and $skip", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.emailTemplateListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'template'",
      top: 10,
      skip: 5,
    });
    expect(page).toEqual(SAMPLE_PAGE);
    const call = lastCall();
    expect(call.method).toBe("GET");
    expect(call.path).toBe(TEMPLATES);
    const params = new URLSearchParams(call.search);
    expect(params.get("$filter")).toBe("name eq 'template'");
    expect(params.get("$top")).toBe("10");
    expect(params.get("$skip")).toBe("5");
    expect(params.get("api-version")).toBe("2023-05-01-preview");
  });

  test("emailTemplateGet decodes the entity and encodes path segments", async () => {
    recorded.length = 0;
    const client = newClient();
    const template = await client.emailTemplateGet({
      resourceGroupName: "rg one",
      serviceName: "apimService1",
      templateName: "newIssueNotificationMessage",
    });
    expect(template).toEqual(SAMPLE_TEMPLATE);
    expect(lastCall().path).toContain("/resourceGroups/rg%20one/");
    expect(lastCall().path.endsWith("/templates/newIssueNotificationMessage")).toBe(true);
  });

  test("emailTemplateGetEntityTag issues HEAD and reads the ETag header", async () => {
    recorded.length = 0;
    const client = newClient();
    const etag = await client.emailTemplateGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "newIssueNotificationMessage",
    });
    expect(etag).toBe('W/"etag-42"');
    expect(lastCall().method).toBe("HEAD");
  });

  test("emailTemplateUpdate sends a PATCH body with If-Match", async () => {
    recorded.length = 0;
    const client = newClient();
    const status = await client.emailTemplateUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "newIssueNotificationMessage",
      ifMatch: "*",
      body: UPDATE_BODY,
    });
    expect(status).toBe(200);
    const call = lastCall();
    expect(call.method).toBe("PATCH");
    expect(call.ifMatch).toBe("*");
    expect(call.contentType).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("emailTemplateCreateOrUpdate sends PUT with If-Match and decodes the result", async () => {
    recorded.length = 0;
    const client = newClient();
    const saved = await client.emailTemplateCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "newIssueNotificationMessage",
      ifMatch: "etag-old",
      body: UPDATE_BODY,
    });
    expect(saved).toEqual(SAMPLE_TEMPLATE);
    expect(lastCall().method).toBe("PUT");
    expect(lastCall().ifMatch).toBe("etag-old");
  });

  test("emailTemplateDelete returns the status code", async () => {
    recorded.length = 0;
    const client = newClient();
    const status = await client.emailTemplateDelete({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "newIssueNotificationMessage",
      ifMatch: "*",
    });
    expect(status).toBe(200);
    expect(lastCall().method).toBe("DELETE");
    expect(lastCall().ifMatch).toBe("*");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    recorded.length = 0;
    flakyHits = 0;
    const client = new OrchidClient({
      baseUrl,
      subscriptionId: "subid",
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const template = await client.emailTemplateGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "flaky",
    });
    expect(template).toEqual(SAMPLE_TEMPLATE);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError for a 404 without retrying", async () => {
    recorded.length = 0;
    const client = new OrchidClient({ baseUrl, subscriptionId: "subid", maxRetries: 3 });
    const error = await client
      .emailTemplateGet({ resourceGroupName: "rg1", serviceName: "svc", templateName: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound", message: "template not found" } });
    }
    expect(recorded).toHaveLength(1);
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const injected = new OrchidClient({
      baseUrl,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.emailTemplateListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");

    const insecure = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => insecure.buildUrl("/templates")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES_TEMPLATE}`,
      `DELETE ${TEMPLATE_TEMPLATE}`,
      `GET ${TEMPLATE_TEMPLATE}`,
      `HEAD ${TEMPLATE_TEMPLATE}`,
      `PATCH ${TEMPLATE_TEMPLATE}`,
      `PUT ${TEMPLATE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute every SDK operation against the mock server", async () => {
    recorded.length = 0;
    const server = createMcpServer(newClient());
    const scope = {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "newIssueNotificationMessage",
    };

    const list = await server.callTool("email_template_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(list.isError).toBeUndefined();
    expect(JSON.parse(list.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);

    const got = await server.callTool("email_template_get", scope);
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(SAMPLE_TEMPLATE);

    const tag = await server.callTool("email_template_get_entity_tag", scope);
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ etag: 'W/"etag-42"' });

    const patched = await server.callTool("email_template_update", {
      ...scope,
      ifMatch: "*",
      body: UPDATE_BODY,
    });
    expect(JSON.parse(patched.content[0]?.text ?? "{}")).toEqual({ status: 200 });

    const put = await server.callTool("email_template_create_or_update", {
      ...scope,
      body: UPDATE_BODY,
    });
    expect(JSON.parse(put.content[0]?.text ?? "{}")).toEqual(SAMPLE_TEMPLATE);

    const removed = await server.callTool("email_template_delete", { ...scope, ifMatch: "*" });
    expect(JSON.parse(removed.content[0]?.text ?? "{}")).toEqual({ status: 200 });

    expect(recorded.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "HEAD",
      "PATCH",
      "PUT",
      "DELETE",
    ]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const server = createMcpServer(newClient());
    const invalid = await server.callTool("email_template_get", {
      resourceGroupName: "",
      serviceName: "apimService1",
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("email_template_get", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      templateName: "missing",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const tools = createMcpTools(newClient());
    const server = createMcpServer(newClient());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(tools).toHaveLength(6);
  });
});
