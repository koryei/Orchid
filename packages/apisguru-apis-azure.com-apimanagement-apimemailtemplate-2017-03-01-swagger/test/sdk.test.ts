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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const TEMPLATE_NAME = "newIssueNotificationMessage";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const ENTITY = `${COLLECTION}/{templateName}`;
const REAL_COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/templates`;
const REAL_ENTITY = `${REAL_COLLECTION}/${TEMPLATE_NAME}`;

const TEMPLATE: EmailTemplateContract = {
  id: REAL_ENTITY,
  name: TEMPLATE_NAME,
  type: "Microsoft.ApiManagement/service/templates",
  properties: {
    body: "<html><body>Hello</body></html>",
    subject: "Your request was received",
    title: "New issue received",
    description: "Sent to developers after they create a new issue.",
    isDefault: true,
    parameters: [{ name: "IssueId", title: "Issue id" }],
  },
};

const PAGE: EmailTemplateCollection = {
  value: [TEMPLATE],
  nextLink: "",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION}`,
      `DELETE ${ENTITY}`,
      `GET ${ENTITY}`,
      `HEAD ${ENTITY}`,
      `PATCH ${ENTITY}`,
      `PUT ${ENTITY}`,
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

  test("exposes the template name enum from the OpenAPI document", () => {
    expect(TEMPLATE_NAMES).toContain("newIssueNotificationMessage");
    expect(TEMPLATE_NAMES).toHaveLength(14);
  });
});

describe("OrchidClient", () => {
  test("listByService hits the templates collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value?.[0]?.properties?.subject).toBe("Your request was received");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(REAL_COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, top: 10, skip: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get retrieves a single email template", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
    });
    expect(result.name).toBe(TEMPLATE_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_ENTITY);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_ENTITY);
  });

  test("delete sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("update sends PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      body: { properties: { subject: "updated" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { subject: "updated" } });
  });

  test("createOrUpdate sends PUT with optional If-Match and returns the entity", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      body: { properties: { subject: "new" } },
    });
    expect(created.id).toBe(REAL_ENTITY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { subject: "new" } });
  });

  test("createOrUpdate forwards If-Match when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(TEMPLATE));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      ifMatch: "etag-1",
      body: { properties: { subject: "new" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    await client.listByService(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      { apiVersion: "2019-12-01" }
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, templateName: TEMPLATE_NAME })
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, templateName: TEMPLATE_NAME })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: "../other", serviceName: SERVICE })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client.get({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        templateName: "../../x",
      })
    ).rejects.toThrow("Invalid templateName");
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByService(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(6);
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
    const result = get.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: "notATemplate",
    });
    expect(result.success).toBe(false);
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "email_template_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      top: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(TEMPLATE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(TEMPLATE_NAME);
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("email_template_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("email_template_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      ifMatch: "*",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TEMPLATE, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("email_template_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      body: { properties: { subject: "created" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("email_template_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
      body: { properties: { subject: "updated" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { subject: "updated" } });
  });

  test("get_entity_tag tool handler issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_get_entity_tag", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("email_template_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      templateName: TEMPLATE_NAME,
    });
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
