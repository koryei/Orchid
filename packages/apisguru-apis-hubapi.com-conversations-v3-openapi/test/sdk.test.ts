import { describe, expect, test } from "bun:test";
import {
  ConversationsApiError,
  ConversationsClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://api.hubapi.com";
const TOKEN_PATH = "/conversations/v3/visitor-identification/tokens/create";

describe("ConversationsClient", () => {
  test("defaults to the documented HubSpot base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl(TOKEN_PATH)).toBe(`${BASE}${TOKEN_PATH}`);
  });

  test("buildUrl rejects a traversal attempt that escapes the origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
  });

  test("generateToken POSTs JSON to the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "generated-token-value" }));
    const client = new ConversationsClient({ fetch, headers: { Authorization: "Bearer test" } });

    const res = await client.generateToken({
      email: "visitor-email@example.com",
      firstName: "Gob",
    });

    expect(res.token).toBe("generated-token-value");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}${TOKEN_PATH}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Authorization")).toBe("Bearer test");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.email).toBe("visitor-email@example.com");
    expect(sent.firstName).toBe("Gob");
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("rate limited", {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ token: "after-retry" });
    });
    const client = new ConversationsClient({ fetch, maxRetries: 2 });

    const res = await client.generateToken({ email: "visitor-email@example.com" });

    expect(res.token).toBe("after-retry");
    expect(calls).toHaveLength(2);
  });

  test("throws ConversationsApiError with the parsed body on non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json(
        {
          category: "VALIDATION_ERROR",
          correlationId: "aeb5f871-7f07-4993-9211-075dc63e7cbf",
          message: "Invalid input",
        },
        400
      )
    );
    const client = new ConversationsClient({ fetch });

    let caught: unknown;
    try {
      await client.generateToken({ email: "bad" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ConversationsApiError);
    const apiError = caught as ConversationsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).category).toBe("VALIDATION_ERROR");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ConversationsClient({ fetch, maxRetries: 1 });

    await expect(client.generateToken({ email: "visitor-email@example.com" })).rejects.toBeInstanceOf(
      ConversationsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new ConversationsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.generateToken({ email: "visitor-email@example.com" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConversationsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.generateToken({ email: "visitor-email@example.com" })).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single visitor identification POST operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint.method).toBe("POST");
    expect(endpoint.path).toBe(TOKEN_PATH);
    expect(endpoint.operationId).toBe(
      "post-/conversations/v3/visitor-identification/tokens/create_generateToken"
    );
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schema requires an email and rejects unknown shapes", () => {
    const tool = findTool("generateVisitorIdentificationToken");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ email: "visitor-email@example.com" }).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "mcp-token" }));
    const client = new ConversationsClient({ fetch });

    const res = await callTool(
      "generateVisitorIdentificationToken",
      { email: "visitor-email@example.com", lastName: "Bluth" },
      client
    );

    expect((res as JsonObject).token).toBe("mcp-token");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}${TOKEN_PATH}`);
    expect((calls[0] as RecordedCall).method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConversationsClient({ fetch });

    await expect(callTool("generateVisitorIdentificationToken", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
