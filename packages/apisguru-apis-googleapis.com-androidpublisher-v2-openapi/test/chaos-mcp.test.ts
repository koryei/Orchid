import { describe, expect, test } from "bun:test";
import { AndroidPublisherClient, ApiError } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

type Handler = (req: Request, url: URL) => Response | Promise<Response>;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function withServer<T>(handler: Handler, run: (baseUrl: string) => Promise<T>): Promise<T> {
  const server = Bun.serve({ port: 0, fetch: (req) => handler(req, new URL(req.url)) });
  try {
    return await run(`http://127.0.0.1:${server.port}/androidpublisher/v2/applications`);
  } finally {
    server.stop(true);
  }
}

function toolName(operationIdSuffix: string): string {
  const tool = MCP_TOOLS.find((entry) => entry.operationId === `androidpublisher.${operationIdSuffix}`);
  if (tool === undefined) {
    throw new Error(`missing MCP tool for ${operationIdSuffix}`);
  }
  return tool.name;
}

describe("chaos: MCP dispatch under failure", () => {
  test("a 429 followed by success is reported as a successful tool result", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return hits === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ id: "edit-9" });
      },
      async (baseUrl) => {
        const client = new AndroidPublisherClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const server = createMcpServer(client);
        const result = await server.callTool(toolName("edits.get"), { packageName: "com.example.app", editId: "e1" });
        expect(result.isError).toBeUndefined();
        expect(result.content[0]?.text).toBe("{\"id\":\"edit-9\"}");
        expect(hits).toBe(2);
      }
    );
  });

  test("an exhausted 503 becomes an isError result prefixed with the status", async () => {
    await withServer(
      () => json({ error: "unavailable" }, 503),
      async (baseUrl) => {
        const client = new AndroidPublisherClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
        const server = createMcpServer(client);
        const result = await server.callTool(toolName("edits.commit"), {
          packageName: "com.example.app",
          editId: "e1",
        });
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text.startsWith("503:")).toBe(true);
      }
    );
  });

  test("malformed JSON surfaces as a tool error without a bogus HTTP prefix", async () => {
    await withServer(
      () => new Response("{broken", { status: 200 }),
      async (baseUrl) => {
        const client = new AndroidPublisherClient({ baseUrl, maxRetries: 0 });
        const server = createMcpServer(client);
        const result = await server.callTool(toolName("edits.tracks.list"), {
          packageName: "com.example.app",
          editId: "e1",
        });
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text).toBe("Malformed JSON response");
      }
    );
  });

  test("empty 204 responses serialize to the JSON null literal", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (baseUrl) => {
        const client = new AndroidPublisherClient({ baseUrl });
        const server = createMcpServer(client);
        const result = await server.callTool(toolName("edits.delete"), { packageName: "com.example.app", editId: "e1" });
        expect(result.isError).toBeUndefined();
        expect(result.content[0]?.text).toBe("null");
      }
    );
  });

  test("a hanging upstream is cut off by the client timeout", async () => {
    await withServer(
      async () => {
        await Bun.sleep(300);
        return json({ late: true });
      },
      async (baseUrl) => {
        const client = new AndroidPublisherClient({ baseUrl, timeoutMs: 30, maxRetries: 0 });
        const server = createMcpServer(client);
        const result = await server.callTool(toolName("reviews.list"), { packageName: "com.example.app" });
        expect(result.isError).toBe(true);
      }
    );
  });

  test("schema validation rejects traversal input before any network call", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return json({});
      },
      async (baseUrl) => {
        const server = createMcpServer(new AndroidPublisherClient({ baseUrl }));
        const result = await server.callTool(toolName("inappproducts.get"), {
          packageName: "com.example.app",
          sku: "../../etc/passwd",
        });
        expect(result.isError).toBe(true);
        expect(hits).toBe(0);
      }
    );
  });

  test("prototype-pollution style input cannot satisfy a strict schema", async () => {
    const server = createMcpServer(new AndroidPublisherClient({ fetch: async () => json({}) }));
    const polluted = JSON.parse(
      "{\"packageName\":\"com.example.app\",\"editId\":\"e1\",\"__proto__\":{\"x\":1}}"
    ) as unknown;
    const result = await server.callTool(toolName("edits.get"), polluted);
    expect(result.isError).toBe(true);
    const ok = await server.callTool(toolName("edits.get"), { packageName: "com.example.app", editId: "e1" });
    expect(ok.isError).toBeUndefined();
  });

  test("CRLF in an injected header aborts the tool call", async () => {
    const client = new AndroidPublisherClient({
      fetch: async () => json({}),
      headers: { "X-Trace": "a\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    const server = createMcpServer(client);
    const result = await server.callTool(toolName("edits.get"), { packageName: "com.example.app", editId: "e1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Invalid CRLF sequence in header value");
  });

  test("ApiError messages survive the trip through the tool result", async () => {
    await withServer(
      () => json({ error: { code: 401, message: "expired" } }, 401),
      async (baseUrl) => {
        const server = createMcpServer(new AndroidPublisherClient({ baseUrl, maxRetries: 0 }));
        const result = await server.callTool(toolName("purchases.subscriptions.get"), {
          packageName: "com.example.app",
          subscriptionId: "monthly",
          token: "tkn",
        });
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text).toBe(
          "401: HTTP 401 for GET /{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}"
        );
      }
    );
  });

  test("concurrent tool calls over a flaky upstream all settle", async () => {
    let hits = 0;
    await withServer(
      () => {
        hits += 1;
        return hits % 3 === 0 ? json({}, 502) : json({ id: `e-${hits}` });
      },
      async (baseUrl) => {
        const server = createMcpServer(new AndroidPublisherClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 }));
        const results = await Promise.all(
          ["a", "b", "c", "d"].map((editId) =>
            server.callTool(toolName("edits.get"), { packageName: "com.example.app", editId })
          )
        );
        expect(results.every((entry) => entry.isError === undefined)).toBe(true);
      }
    );
  });

  test("ApiError keeps its status and body for downstream consumers", async () => {
    await withServer(
      () => json({ error: "conflict" }, 409),
      async (baseUrl) => {
        const client = new AndroidPublisherClient({ baseUrl, maxRetries: 0 });
        const error = await client.editsValidate("com.example.app", "e1").catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.name).toBe("ApiError");
          expect(error.status).toBe(409);
          expect(error.body).toEqual({ error: "conflict" });
        }
      }
    );
  });
});
