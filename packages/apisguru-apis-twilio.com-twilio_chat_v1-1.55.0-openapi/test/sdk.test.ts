import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  search: string;
  headers: Headers;
  body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let failuresBeforeSuccess = 0;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      captured.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });

      if (url.pathname === "/retry" && failuresBeforeSuccess > 0) {
        failuresBeforeSuccess -= 1;
        return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (url.pathname === "/broken") {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname === "/missing") {
        return json({ code: 20404, message: "The requested resource was not found" }, 404);
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json({ sid: "IS00000000000000000000000000000001", path: url.pathname, search: url.search });
    },
  });
  baseUrl = server.url.origin;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

describe("endpoint parity", () => {
  test("SDK and MCP expose the same 40 operations with real schemas and handlers", () => {
    expect(SDK_ENDPOINTS.length).toBe(40);
    expect(MCP_TOOLS.length).toBe(40);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      const key = `${tool.method} ${tool.path}`;
      expect(SDK_ENDPOINTS.some((e) => `${e.method} ${e.path}` === key)).toBe(true);
    }
    const unique = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(unique.size).toBe(40);
  });
});

describe("SDK requests", () => {
  test("GET list substitutes path parameters and appends query parameters", async () => {
    captured.length = 0;
    const result = await client().call<{ path: string }>("ListChannel", {
      pathParams: { ServiceSid: "IS00000000000000000000000000000001" },
      query: { PageSize: 20, Page: 0, Type: ["public", "private"] },
    });
    expect(result.path).toBe("/v1/Services/IS00000000000000000000000000000001/Channels");
    const sent = captured[0];
    expect(sent?.method).toBe("GET");
    expect(sent?.search).toBe("?PageSize=20&Page=0&Type=public&Type=private");
  });

  test("POST sends a form-encoded body with the right content type", async () => {
    captured.length = 0;
    await client().call("CreateMessage", {
      pathParams: {
        ServiceSid: "IS00000000000000000000000000000001",
        ChannelSid: "CH00000000000000000000000000000001",
      },
      body: { Body: "hello world", From: "system" },
    });
    const sent = captured[0];
    expect(sent?.method).toBe("POST");
    expect(sent?.path).toBe(
      "/v1/Services/IS00000000000000000000000000000001/Channels/CH00000000000000000000000000000001/Messages"
    );
    expect(sent?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    expect(sent?.body).toBe("Body=hello+world&From=system");
  });

  test("DELETE resolves to an empty result for 204 responses", async () => {
    captured.length = 0;
    const result = await client().call("DeleteCredential", {
      pathParams: { Sid: "CR00000000000000000000000000000001" },
    });
    expect(result).toBeUndefined();
    expect(captured[0]?.method).toBe("DELETE");
    expect(captured[0]?.path).toBe("/v1/Credentials/CR00000000000000000000000000000001");
    expect(captured[0]?.body).toBe("");
  });

  test("basic auth credentials become an Authorization header", async () => {
    captured.length = 0;
    await client({ username: "AC123", password: "secret" }).call("ListService");
    expect(captured[0]?.headers.get("authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("429 responses are retried before the call succeeds", async () => {
    failuresBeforeSuccess = 1;
    const result = await client({ maxRetries: 2 }).request<{ path: string }>("GET", "/retry");
    expect(result.path).toBe("/retry");
    expect(failuresBeforeSuccess).toBe(0);
  });

  test("malformed JSON on a successful response raises ApiError", async () => {
    await expect(client().request("GET", "/broken")).rejects.toBeInstanceOf(ApiError);
  });

  test("non-retryable HTTP errors surface status and body", async () => {
    try {
      await client().request("GET", "/missing");
      throw new Error("expected request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      expect(apiError.body).toEqual({ code: 20404, message: "The requested resource was not found" });
    }
  });

  test("missing path parameters and unknown operations are rejected locally", async () => {
    expect(() => client().buildUrl("/v1/Credentials/{Sid}")).toThrow("Missing path parameter: Sid");
    await expect(client().call("NoSuchOperation")).rejects.toThrow("Unknown operationId: NoSuchOperation");
  });
});

describe("MCP tool handlers", () => {
  test("a tool handler forwards parsed input to the SDK", async () => {
    captured.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "FetchService");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ sid: "IS00000000000000000000000000000001" });
    expect(result?.isError).toBeUndefined();
    expect(captured[0]?.path).toBe("/v1/Services/IS00000000000000000000000000000001");
    const first = result?.content[0];
    expect(first?.type).toBe("text");
    expect(JSON.parse(first?.text ?? "{}")).toEqual({
      sid: "IS00000000000000000000000000000001",
      path: "/v1/Services/IS00000000000000000000000000000001",
      search: "",
    });
  });

  test("a tool handler reports invalid input as an error result", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "FetchService");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
  });

  test("the MCP server dispatches tools by name and rejects unknown ones", async () => {
    const mcp = createMcpServer(client());
    expect(mcp.name).toBe("apisguru-apis-twilio.com-twilio_chat_v1-1.55.0-openapi");
    expect(mcp.listTools().length).toBe(40);
    const fetchService = mcp.listTools().find((entry) => entry.name === "fetch_service");
    expect(fetchService).toBeDefined();
    const ok = await mcp.callTool("fetch_service", { sid: "IS00000000000000000000000000000001" });
    expect(ok.isError).toBeUndefined();
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
