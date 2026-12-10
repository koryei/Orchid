import { describe, expect, it } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS, callTool, createClient, createMcpServer } from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const subscriptionBody = {
  active: true,
  createdAt: "2020-01-24T16:27:59Z",
  eventType: "contact.propertyChange",
  id: "42",
  propertyName: "email",
};

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ results: [subscriptionBody] }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_subscriptions", { appId: 8 });

    expect(result).toEqual({ results: [subscriptionBody] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.example.test/webhooks/v3/8/subscriptions");
  });

  it("creates a subscription through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(subscriptionBody, { status: 201 }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const result = await callTool(client, "create_subscription", {
      appId: 2,
      subscription: { eventType: "contact.creation" },
    });

    expect(result).toEqual(subscriptionBody);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ eventType: "contact.creation" });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const error = await callTool(client, "get_subscription", { appId: -1 }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://api.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
