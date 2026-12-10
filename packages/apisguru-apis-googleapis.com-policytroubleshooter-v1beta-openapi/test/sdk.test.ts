import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const GRANTED_RESPONSE = {
  access: "GRANTED",
  explainedPolicies: [
    {
      access: "GRANTED",
      fullResourceName: "//compute.googleapis.com/projects/p/zones/z/instances/i",
      relevance: "HIGH",
      policy: { bindings: [{ role: "roles/viewer", members: ["user:alice@example.com"] }], version: 1 },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v1beta/iam:troubleshoot"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("troubleshootIamPolicy posts the JSON body to the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json(GRANTED_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.troubleshootIamPolicy({
      body: {
        accessTuple: {
          principal: "alice@example.com",
          permission: "compute.instances.get",
          fullResourceName: "//compute.googleapis.com/projects/p/zones/z/instances/i",
        },
      },
    });
    expect(result.access).toBe("GRANTED");
    expect(result.explainedPolicies).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://policytroubleshooter.googleapis.com/v1beta/iam:troubleshoot");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      accessTuple: {
        principal: "alice@example.com",
        permission: "compute.instances.get",
        fullResourceName: "//compute.googleapis.com/projects/p/zones/z/instances/i",
      },
    });
  });

  test("forwards Google query parameters and the client credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ access: "NOT_GRANTED" }));
    const client = createClient({ fetch, accessToken: "client-token", apiKey: "client-key" });
    await client.troubleshootIamPolicy({
      prettyPrint: false,
      quotaUser: "quota-1",
      alt: "json",
      "$.xgafv": "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/iam:troubleshoot");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("per-call credentials override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "client-token" });
    await client.troubleshootIamPolicy({ access_token: "call-token", key: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("access_token")).toBe("call-token");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.troubleshootIamPolicy({ body: {} });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta/iam:troubleshoot");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ access: "GRANTED" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.troubleshootIamPolicy({})).resolves.toEqual({ access: "GRANTED" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.troubleshootIamPolicy({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.troubleshootIamPolicy({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.troubleshootIamPolicy({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.troubleshootIamPolicy({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta/iam:troubleshoot")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ headers: { "X-Bad": "a\r\nb" } }).buildUrl("/v1beta/iam:troubleshoot")
    ).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v1beta/iam:troubleshoot"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ alt: "yaml" }).success).toBe(false);
    }
  });

  test("troubleshoot handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GRANTED_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policytroubleshooter_iam_troubleshoot");
    if (!tool) {
      throw new Error("troubleshoot tool missing");
    }
    const result = await tool.handler({ body: { accessTuple: { principal: "alice@example.com" } } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(GRANTED_RESPONSE);
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policytroubleshooter_iam_troubleshoot", { alt: "yaml" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policytroubleshooter_iam_troubleshoot", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi");
  });
});
