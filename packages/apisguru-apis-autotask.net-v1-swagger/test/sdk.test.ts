import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiError, AutotaskClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: string | null;
}

function mockFetch(responses: readonly Response[]): {
  calls: RecordedCall[];
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({
      url: input instanceof Request ? input.url : String(input),
      method: init?.method ?? (input instanceof Request ? input.method : "GET"),
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    const response = responses[index] ?? responses[responses.length - 1];
    index += 1;
    if (!response) {
      throw new Error("no mock response configured");
    }
    return response.clone();
  };
  return { calls, fetch };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const clientOptions = {
  baseUrl: "https://webservices5.autotask.net/ATServicesRest",
  integrationCode: "code-123",
  username: "user@example.com",
  secret: "s3cret",
};

describe("SDK endpoint manifest", () => {
  test("SDK_ENDPOINTS matches 100% of the OpenAPI operations", () => {
    const specPath = path.join(
      import.meta.dir,
      "..",
      "..",
      "..",
      "specs",
      "valid",
      "apisguru-apis-autotask.net-v1-swagger.json"
    );
    const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as {
      paths: Record<string, Record<string, unknown>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected = new Set<string>();
    for (const [p, ops] of Object.entries(doc.paths)) {
      for (const m of methods) {
        if (ops[m]) expected.add(`${m.toUpperCase()} ${p}`);
      }
    }
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(actual.size).toBe(expected.size);
    expect(actual.size).toBe(2958);
    for (const key of expected) expect(actual.has(key)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("SDK requests", () => {
  test("GET fills path params, query and auth headers", async () => {
    const mock = mockFetch([jsonResponse({ item: { id: 7 } })]);
    const client = new AutotaskClient({ ...clientOptions, fetch: mock.fetch });
    const result = await client.get<{ item: { id: number } }>("/V1.0/Companies/{id}", {
      pathParams: { id: 7 },
      query: { fields: "CompanyName", empty: "" },
    });
    expect(result.item.id).toBe(7);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://webservices5.autotask.net/ATServicesRest/V1.0/Companies/7?fields=CompanyName"
    );
    expect(call?.headers["apiintegrationcode"]).toBe("code-123");
    expect(call?.headers["username"]).toBe("user@example.com");
    expect(call?.headers["secret"]).toBe("s3cret");
    expect(call?.headers["accept"]).toBe("application/json");
    expect(call?.body).toBeNull();
  });

  test("POST serializes the JSON body and content type", async () => {
    const mock = mockFetch([jsonResponse({ itemId: 42 })]);
    const client = createClient({ ...clientOptions, fetch: mock.fetch });
    const result = await client.post<{ itemId: number }>("/V1.0/Tickets", { body: { title: "Hello" } });
    expect(result.itemId).toBe(42);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ title: "Hello" });
  });

  test("queryEntity sets the search parameter on the query endpoint", async () => {
    const mock = mockFetch([jsonResponse({ items: [] })]);
    const client = new AutotaskClient({ ...clientOptions, fetch: mock.fetch });
    await client.queryEntity("/V1.0/Contacts", "id eq 5");
    expect(mock.calls[0]?.url).toBe(
      "https://webservices5.autotask.net/ATServicesRest/V1.0/Contacts/query?search=id+eq+5"
    );
  });

  test("retries 429 with Retry-After then succeeds", async () => {
    const mock = mockFetch([
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }),
      jsonResponse({ ok: true }),
    ]);
    const client = new AutotaskClient({ ...clientOptions, fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get<{ ok: boolean }>("/V1.0/Companies/entityInformation");
    expect(result.ok).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = mockFetch([jsonResponse({ message: "Unauthorized" }, 401)]);
    const client = new AutotaskClient({ ...clientOptions, fetch: mock.fetch, baseDelayMs: 1 });
    let captured: unknown = null;
    try {
      await client.get("/V1.0/Tickets/{id}", { pathParams: { id: 1 } });
    } catch (error) {
      captured = error;
    }
    expect(captured instanceof ApiError).toBe(true);
    expect((captured as ApiError).status).toBe(401);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects unknown endpoints, unsafe path params and CRLF headers", async () => {
    const mock = mockFetch([jsonResponse({})]);
    const client = new AutotaskClient({ ...clientOptions, fetch: mock.fetch });
    expect(client.hasEndpoint("TRACE", "/nope")).toBe(false);
    expect(client.hasEndpoint("get", "/VersionInformation")).toBe(true);
    await expect(client.get("/Not/A/Real/Path")).rejects.toThrow("Unknown endpoint");
    await expect(client.get("/V1.0/Companies/{id}", { pathParams: { id: "../../admin" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.get("/VersionInformation", { headers: { "X-Test": "a\r\nb" } })).rejects.toThrow(
      "Invalid CRLF"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tools", () => {
  test("handler executes the bound endpoint", async () => {
    const mock = mockFetch([jsonResponse({ item: { id: 3, name: "Acme" } })]);
    const server = createMcpServer(new AutotaskClient({ ...clientOptions, fetch: mock.fetch }));
    const tool = server.tools.find((t) => t.method === "GET" && t.path === "/V1.0/Companies/{id}");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ pathParams: { id: 3 } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("Acme");
    expect(mock.calls[0]?.url.endsWith("/V1.0/Companies/3")).toBe(true);
  });

  test("invalid input is rejected by the strict Zod schema", async () => {
    const mock = mockFetch([jsonResponse({})]);
    const server = createMcpServer(new AutotaskClient({ ...clientOptions, fetch: mock.fetch }));
    const tool = server.tools[0];
    expect(tool).toBeDefined();
    const result = await tool?.handler({ unknownField: true });
    expect(result?.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });

  test("callTool reports errors and unknown tool names", async () => {
    const mock = mockFetch([jsonResponse({ message: "Forbidden" }, 403)]);
    const server = createMcpServer(new AutotaskClient({ ...clientOptions, fetch: mock.fetch }));
    const tool = server.tools[0];
    expect(tool).toBeDefined();
    const failed = await server.callTool(tool?.name ?? "", {});
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(MCP_SERVER.tools.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
