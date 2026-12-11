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
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const templatesPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const templatePath = `${templatesPath}/{templateName}`;
const resolvedTemplatesPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/templates";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${templatesPath}`,
      `HEAD ${templatePath}`,
      `GET ${templatePath}`,
      `PUT ${templatePath}`,
      `PATCH ${templatePath}`,
      `DELETE ${templatePath}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listEmailTemplates builds the template path with api-version and filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "welcome" }], count: 1 }));
    const client = new OrchidClient({ fetch });
    const result = await client.listEmailTemplates({ ...scope, filter: "name eq 'welcome'", top: 10, skip: 2 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(resolvedTemplatesPath);
    expect(call?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'welcome'");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("2");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getEmailTemplateEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const client = createClient({ fetch });
    const result = await client.getEmailTemplateEntityTag({ ...scope, templateName: "welcome" });
    expect(result.etag).toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(`${resolvedTemplatesPath}/welcome`);
  });

  test("getEmailTemplate decodes the contract payload", async () => {
    const contract = { id: "/templates/welcome", name: "welcome", properties: { subject: "Hi" } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    const result = await client.getEmailTemplate({ ...scope, templateName: "welcome" });
    expect(result).toEqual(contract);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(`${resolvedTemplatesPath}/welcome`);
  });

  test("createOrUpdateEmailTemplate sends a JSON body and optional If-Match", async () => {
    const payload = { properties: { subject: "Welcome", body: "<p>Hi</p>" } };
    const { fetch, calls } = mockFetch(() => json({ name: "welcome", properties: payload.properties }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateEmailTemplate({
      ...scope,
      templateName: "welcome",
      body: payload,
      ifMatch: '"v1"',
    });
    expect(result.name).toBe("welcome");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("updateEmailTemplate requires If-Match and uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "welcome" }));
    const client = new OrchidClient({ fetch });
    await client.updateEmailTemplate({
      ...scope,
      templateName: "welcome",
      body: { properties: { title: "Welcome" } },
      ifMatch: '"v2"',
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v2"');
  });

  test("deleteEmailTemplate resolves on 204 with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteEmailTemplate({ ...scope, templateName: "welcome", ifMatch: '"v3"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v3"');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEmailTemplates(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEmailTemplate({ ...scope, templateName: "welcome" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listEmailTemplates(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEmailTemplate({ ...scope, templateName: "welcome" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and CRLF injection in path parameters", async () => {
    const client = new OrchidClient();
    await expect(client.getEmailTemplate({ ...scope, templateName: "../secrets" })).rejects.toThrow(
      "traversal blocked"
    );
    await expect(
      client.getEmailTemplate({ ...scope, templateName: "welcome\r\nX-Injected: 1" })
    ).rejects.toThrow("CRLF");
    await expect(client.getEmailTemplate({ ...scope, templateName: "" })).rejects.toThrow(
      "Missing path parameter"
    );
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/templates")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listEmailTemplates(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${templatesPath}`,
      `HEAD ${templatePath}`,
      `GET ${templatePath}`,
      `PUT ${templatePath}`,
      `PATCH ${templatePath}`,
      `DELETE ${templatePath}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("email_template_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "welcome" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "email_template_get");
    if (!tool) {
      throw new Error("email_template_get tool missing");
    }
    const result = await tool.handler({ ...scope, templateName: "welcome" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"welcome"}');
    expect(calls[0]?.url.pathname).toBe(`${resolvedTemplatesPath}/welcome`);
  });

  test("email_template_delete handler reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_delete", {
      ...scope,
      templateName: "welcome",
      ifMatch: '"v1"',
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":true}');
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("email_template_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "precondition failed" }, 412));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("email_template_update", { ...scope, templateName: "welcome" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("email_template_update", {
      ...scope,
      templateName: "welcome",
      body: { properties: { title: "Welcome" } },
      ifMatch: '"stale"',
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("email_template_create_or_update forwards an optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "welcome" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("email_template_create_or_update", {
      ...scope,
      templateName: "welcome",
      body: { properties: { subject: "Hello" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
