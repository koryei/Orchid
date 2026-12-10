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
    calls.push({
      url: url.toString(),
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

const account = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "myAutomationAccount33",
};

const configurationsTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/configurations";
const configurationTemplate = `${configurationsTemplate}/{configurationName}`;

const configurationsPath =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/configurations";

const expectedEndpoints: string[] = [
  `GET ${configurationsTemplate}`,
  `DELETE ${configurationTemplate}`,
  `GET ${configurationTemplate}`,
  `PATCH ${configurationTemplate}`,
  `PUT ${configurationTemplate}`,
  `GET ${configurationTemplate}/content`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(expectedEndpoints);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listConfigurations hits the collection path with api-version and OData params", async () => {
    const page = { totalCount: 1, value: [{ id: "cfg", name: "SetupServer" }] };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.listConfigurations({
      ...account,
      filter: "contains(name,'server')",
      skip: 0,
      top: 2,
      inlinecount: "allpages",
    });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(configurationsPath);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("contains(name,'server')");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$inlinecount")).toBe("allpages");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getConfiguration decodes the configuration resource", async () => {
    const config = { name: "TemplateBasic", properties: { state: "Published" as const } };
    const { fetch, calls } = mockFetch(() => json(config));
    const client = createClient({ fetch });
    const result = await client.getConfiguration({ ...account, configurationName: "TemplateBasic" });
    expect(result).toEqual(config);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${configurationsPath}/TemplateBasic`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("deleteConfiguration resolves without a body on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteConfiguration({ ...account, configurationName: "TemplateBasic" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${configurationsPath}/TemplateBasic`);
  });

  test("createOrUpdateConfiguration PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "SetupServer" }, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      location: "East US 2",
      properties: {
        source: { type: "embeddedContent" as const, value: "Configuration ConfigName {}" },
      },
    };
    const result = await client.createOrUpdateConfiguration({
      ...account,
      configurationName: "SetupServer",
      body,
    });
    expect(result).toEqual({ name: "SetupServer" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateConfiguration PATCHes the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "SetupServer", etag: "1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateConfiguration({
      ...account,
      configurationName: "SetupServer",
      body: { tags: { env: "test" } },
    });
    expect(result.etag).toBe("1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("getConfigurationContent returns the raw script text", async () => {
    const script = "Configuration ConfigName {\r\n    Node localhost { }\r\n}";
    const { fetch } = mockFetch(
      () => new Response(script, { status: 200, headers: { "Content-Type": "text/powershell" } })
    );
    const client = new OrchidClient({ fetch });
    const content = await client.getConfigurationContent({
      ...account,
      configurationName: "ConfigName",
    });
    expect(content).toBe(script);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getConfiguration({ ...account, configurationName: "ok" })
    ).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listConfigurations(account).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe(JSON.stringify({ code: "Unavailable" }));
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listConfigurations(account)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getConfiguration({ ...account, configurationName: "cfg" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.getConfiguration(
        { ...account, configurationName: "cfg" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP protocols and keeps requests on the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/subid");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid");
  });

  test("rejects CRLF header injection and empty path params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(
      client.getConfiguration({ ...account, configurationName: "cfg" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
    expect(() => client.configurationPath({ ...account, configurationName: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(expectedEndpoints);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_configurations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalCount: 0, value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_configurations");
    if (!tool) {
      throw new Error("list_configurations tool missing");
    }
    const result = await tool.handler({ ...account, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ totalCount: 0, value: [] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("get_configuration_content handler returns the script text", async () => {
    const { fetch } = mockFetch(() => new Response("Configuration ConfigName {}", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_configuration_content", {
      ...account,
      configurationName: "ConfigName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("Configuration ConfigName {}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_configuration", { ...account });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_configuration", {
      ...account,
      configurationName: "cfg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update_configuration handler sends the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "SetupServer" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_or_update_configuration", {
      ...account,
      configurationName: "SetupServer",
      body: { properties: { source: { type: "uri", value: "https://example.test/cfg.ps1" } } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("delete_configuration and update_configuration handlers execute", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ etag: "2" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_configuration", {
      ...account,
      configurationName: "cfg",
    });
    expect(deleted.isError).toBeUndefined();
    const updated = await server.callTool("update_configuration", {
      ...account,
      configurationName: "cfg",
      body: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ etag: "2" });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });
});
