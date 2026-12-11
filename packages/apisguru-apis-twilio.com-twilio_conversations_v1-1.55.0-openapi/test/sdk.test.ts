import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly contentType: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      if (request.method !== "GET") {
        recorded.push({
          method: request.method,
          path: url.pathname,
          query: url.search,
          contentType: request.headers.get("content-type"),
        });
        return new Response(JSON.stringify({ sid: "CH00000000000000000000000000000001" }), {
          status: 201,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("Missing")) {
        return new Response(JSON.stringify({ code: 20404, message: "not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/v1/Services") {
        return new Response(JSON.stringify({ services: [{ sid: "IS00000000000000000000000000000001" }], meta: {} }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/Messages")) {
        return new Response(JSON.stringify({ messages: [{ sid: "IM00000000000000000000000000000001" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/v1/Configuration") {
        return new Response(JSON.stringify({ account_sid: "AC00000000000000000000000000000001" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ sid: "IS00000000000000000000000000000001" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, username: "AC00000000000000000000000000000001", password: "secret" });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(101);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(101);
    expect(keys.has("GET /v1/Configuration")).toBe(true);
    expect(keys.has("DELETE /v1/Services/{ChatServiceSid}/Conversations/{ConversationSid}/Messages/{Sid}")).toBe(true);
  });

  test("table-driven tools expose one MCP tool per endpoint with a Zod input schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("SDK requests over a local mock server", () => {
  test("ListService fetches the service collection", async () => {
    const data = await makeClient().call<{ services: { sid: string }[] }>("ListService", {
      query: { PageSize: 5 },
    });
    expect(data.services[0]?.sid).toBe("IS00000000000000000000000000000001");
  });

  test("ListConversationMessage substitutes path parameters", async () => {
    const data = await makeClient().call<{ messages: { sid: string }[] }>("ListConversationMessage", {
      path: { ConversationSid: "CH00000000000000000000000000000002" },
      query: { Order: "desc" },
    });
    expect(data.messages[0]?.sid).toBe("IM00000000000000000000000000000001");
  });

  test("CreateService posts a form-encoded body", async () => {
    recorded.length = 0;
    const data = await makeClient().call<{ sid: string }>("CreateService", {
      form: { FriendlyName: "support" },
    });
    expect(data.sid).toBe("CH00000000000000000000000000000001");
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.path).toBe("/v1/Services");
    expect(recorded[0]?.contentType).toContain("application/x-www-form-urlencoded");
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const error = await makeClient()
      .request("GET", "/v1/Missing")
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as { status: number }).status).toBe(404);
  });

  test("rejects unknown operationIds and encodes path values", async () => {
    await expect(makeClient().call("NoSuchOperation")).rejects.toThrow("Unknown operationId");
    const url = makeClient().buildUrl("/v1/Services/IS 1/Users", { Page: 2 });
    expect(url.pathname).toBe("/v1/Services/IS%201/Users");
    expect(url.searchParams.get("Page")).toBe("2");
  });
});

describe("MCP tool handlers", () => {
  test("handler executes the bound endpoint and returns text content", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("FetchConfiguration", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("AC00000000000000000000000000000001");
  });

  test("handler validates required path parameters", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "FetchService");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({});
    expect(parsed?.success).toBe(false);
  });

  test("handler reports API errors as MCP error results", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("FetchConversation", { Sid: "Missing" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404")).toBe(true);
  });
});
