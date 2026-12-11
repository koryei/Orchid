import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
} from "../src/index";

interface RecordedRequest {
  path: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const requests: RecordedRequest[] = [];
const hitsByPath = new Map<string, number>();
let baseUrl = "";
let server: ReturnType<typeof Bun.serve>;

const SERVICE_PREFIX =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc";

const hit = (path: string): number => {
  const next = (hitsByPath.get(path) ?? 0) + 1;
  hitsByPath.set(path, next);
  return next;
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const attempt = hit(url.pathname);
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      requests.push({
        path: `${url.pathname}${url.search}`,
        method: request.method.toUpperCase(),
        headers: new Headers(request.headers),
        body: hasBody ? await request.text() : undefined,
      });
      if (url.pathname.endsWith("/templates/throttled") && attempt === 1) {
        return new Response(JSON.stringify({ error: "throttled" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      if (url.pathname.endsWith("/templates/broken")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { etag: 'W/"abc"' } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === `${SERVICE_PREFIX}/templates`) {
        return new Response(
          JSON.stringify({
            value: [
              { name: "newIssueNotificationMessage", properties: { subject: "New issue" } },
              { name: "quotaLimitApproachingMessage", properties: { subject: "Quota" } },
            ],
            nextLink: null,
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      const name = url.pathname.split("/").pop() ?? "unknown";
      return new Response(
        JSON.stringify({ name, properties: { subject: "Updated", body: "<p>hi</p>" } }),
        {
          status: request.method === "PUT" ? 201 : 200,
          headers: { "content-type": "application/json" },
        }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const servicePath = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serviceName: "svc",
};

const templatePath = { ...servicePath, templateName: "newIssueNotificationMessage" };

const lastRequest = (): RecordedRequest | undefined => requests[requests.length - 1];

const urlOf = (request: RecordedRequest | undefined): URL =>
  new URL(`${baseUrl}${request?.path ?? ""}`);

describe("SDK client", () => {
  it("exposes one endpoint per OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(6);
    const pairs = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(pairs.size).toBe(6);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.method).sort()).toEqual([
      "DELETE",
      "GET",
      "GET",
      "HEAD",
      "PATCH",
      "PUT",
    ]);
  });

  it("lists email templates with the api-version query and bearer token", async () => {
    const client = createClient({ baseUrl, token: "token-1" });
    const response = await client.EmailTemplate_ListByService({
      path: servicePath,
      query: { "$top": 5, "$filter": "startswith(name, 'new')" },
    });
    expect(response.status).toBe(200);
    const data = response.data as { value: { name: string }[] };
    expect(data.value).toHaveLength(2);
    const request = lastRequest();
    const url = urlOf(request);
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/templates`);
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("startswith(name, 'new')");
  });

  it("gets a single template and returns parsed JSON", async () => {
    const client = createClient({ baseUrl });
    const response = await client.EmailTemplate_Get({ path: templatePath });
    expect(response.status).toBe(200);
    const data = response.data as { name: string };
    expect(data.name).toBe("newIssueNotificationMessage");
    expect(urlOf(lastRequest()).pathname).toBe(
      `${SERVICE_PREFIX}/templates/newIssueNotificationMessage`
    );
  });

  it("creates or updates a template with a JSON body", async () => {
    const client = createClient({ baseUrl });
    const response = await client.EmailTemplate_CreateOrUpdate({
      path: templatePath,
      headers: { "If-Match": "*" },
      body: { properties: { subject: "Updated" } },
    });
    expect(response.status).toBe(201);
    const request = lastRequest();
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: { subject: "Updated" } });
  });

  it("patches a template and resets it with DELETE", async () => {
    const client = createClient({ baseUrl });
    const patched = await client.EmailTemplate_Update({
      path: templatePath,
      body: { properties: { title: "T" } },
    });
    expect(patched.status).toBe(200);
    expect(lastRequest()?.method).toBe("PATCH");
    const deleted = await client.EmailTemplate_Delete({
      path: templatePath,
      headers: { "If-Match": "*" },
    });
    expect(deleted.status).toBe(204);
    expect(deleted.data).toBeUndefined();
    expect(lastRequest()?.method).toBe("DELETE");
  });

  it("exposes the ETag header for the entity-tag HEAD request", async () => {
    const client = createClient({ baseUrl });
    const response = await client.EmailTemplate_GetEntityTag({ path: templatePath });
    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('W/"abc"');
    expect(lastRequest()?.method).toBe("HEAD");
  });

  it("rejects calls with a missing path parameter", async () => {
    const client = createClient({ baseUrl });
    await expect(
      client.call("EmailTemplate_Get", { path: { ...servicePath, templateName: "" } })
    ).rejects.toThrow(/Missing path parameter "templateName"/);
  });

  it("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const client = createClient({ baseUrl, retryBaseMs: 1, maxRetries: 2 });
    const before = requests.length;
    const response = await client.EmailTemplate_Get({
      path: { ...servicePath, templateName: "throttled" },
    });
    expect(response.ok).toBe(true);
    expect(requests.length - before).toBe(2);
  });

  it("surfaces HTTP failures as SdkError with the response status", async () => {
    const client = createClient({ baseUrl, maxRetries: 0 });
    const failure = client.EmailTemplate_Delete({
      path: { ...servicePath, templateName: "broken" },
      headers: { "If-Match": "*" },
    });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  it("times out slow responses through AbortController", async () => {
    const slow = Bun.serve({
      port: 0,
      fetch: async (): Promise<Response> => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return new Response("{}", { status: 200 });
      },
    });
    try {
      const client = createClient({ baseUrl: `http://127.0.0.1:${slow.port}`, timeoutMs: 5 });
      await expect(client.EmailTemplate_Get({ path: templatePath })).rejects.toThrow(
        /timed out after 5ms/
      );
    } finally {
      slow.stop(true);
    }
  });
});

const pathFor = (template: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    out[name] = name === "templateName" ? "newIssueNotificationMessage" : "sample";
  }
  return out;
};

const BODY_TOOL_IDS = new Set(["EmailTemplate_CreateOrUpdate", "EmailTemplate_Update"]);

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      const minimal: Record<string, unknown> = { path: pathFor(tool.path) };
      if (BODY_TOOL_IDS.has(tool.operationId)) {
        expect(tool.inputSchema.safeParse(minimal).success).toBe(false);
        minimal.body = { properties: { subject: "S" } };
      }
      expect(tool.inputSchema.safeParse(minimal).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...minimal, extra: 1 }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const mcp = createMcpServer({ baseUrl });
    const response = await mcp.callTool("apimanagement_email_template_list_by_service", {
      path: servicePath,
      query: { filter: "name eq 'x'", top: 3, skip: 0 },
    });
    expect(response.status).toBe(200);
    const url = urlOf(lastRequest());
    expect(url.pathname).toBe(`${SERVICE_PREFIX}/templates`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("forwards template path parameters, headers and bodies", async () => {
    const mcp = createMcpServer({ baseUrl });
    await mcp.callTool("apimanagement_email_template_update", {
      path: templatePath,
      headers: { "If-Match": "*" },
      body: { properties: { subject: "S" } },
    });
    const request = lastRequest();
    expect(request?.method).toBe("PATCH");
    expect(urlOf(request).pathname).toBe(
      `${SERVICE_PREFIX}/templates/newIssueNotificationMessage`
    );
    expect(request?.headers.get("if-match")).toBe("*");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: { subject: "S" } });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const mcp = createMcpServer({ baseUrl });
    await expect(mcp.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "EmailTemplate_Get");
    expect(getTool).toBeDefined();
    await expect(getTool?.handler({ path: templatePath, extra: true })).rejects.toThrow();
    await expect(getTool?.handler({ path: templatePath, query: { top: -1 } })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const mcp = createMcpServer();
    const listed = mcp.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("apimanagement_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
