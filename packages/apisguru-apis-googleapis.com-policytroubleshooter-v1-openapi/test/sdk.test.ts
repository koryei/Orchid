import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TroubleshootIamPolicyResponse,
} from "../src/client";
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

const GRANTED_RESPONSE: TroubleshootIamPolicyResponse = {
  access: "GRANTED",
  explainedPolicies: [
    {
      access: "GRANTED",
      fullResourceName: "//storage.googleapis.com/projects/_/buckets/b1",
      relevance: "HIGH",
      policy: { bindings: [{ role: "roles/storage.objectViewer", members: ["user:alice@example.com"] }], version: 3 },
      bindingExplanations: [
        {
          access: "GRANTED",
          role: "roles/storage.objectViewer",
          rolePermission: "ROLE_PERMISSION_INCLUDED",
          relevance: "HIGH",
          memberships: {
            "user:alice@example.com": { membership: "MEMBERSHIP_INCLUDED", relevance: "HIGH" },
          },
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v1/iam:troubleshoot"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("policytroubleshooter.iam.troubleshoot");
  });
});

describe("OrchidClient", () => {
  test("troubleshootIamPolicy POSTs the access tuple as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(GRANTED_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.troubleshootIamPolicy({
      accessTuple: {
        principal: "user:alice@example.com",
        permission: "storage.objects.get",
        fullResourceName: "//storage.googleapis.com/projects/_/buckets/b1",
      },
    });
    expect(result.access).toBe("GRANTED");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://policytroubleshooter.googleapis.com/v1/iam:troubleshoot");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      accessTuple: {
        principal: "user:alice@example.com",
        permission: "storage.objects.get",
        fullResourceName: "//storage.googleapis.com/projects/_/buckets/b1",
      },
    });
  });

  test("forwards global query parameters and client credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ access: "NOT_GRANTED" }));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    await client.troubleshootIamPolicy({}, { prettyPrint: true, alt: "json", quotaUser: "quota-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/iam:troubleshoot");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
  });

  test("per-call credentials override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "client-key", baseUrl: "https://example.test/root/" });
    await client.troubleshootIamPolicy({}, { key: "call-key", xgafv: "2", callback: "cb", uploadProtocol: "raw" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/v1/iam:troubleshoot");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ access: "GRANTED" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.troubleshootIamPolicy();
    expect(result.access).toBe("GRANTED");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.troubleshootIamPolicy().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.troubleshootIamPolicy()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.troubleshootIamPolicy()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.troubleshootIamPolicy({}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/iam:troubleshoot")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v1/iam:troubleshoot"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("iam_troubleshoot handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GRANTED_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iam_troubleshoot");
    if (!tool) {
      throw new Error("iam_troubleshoot tool missing");
    }
    const result = await tool.handler({
      accessTuple: { principal: "user:alice@example.com", permission: "storage.objects.get" },
      prettyPrint: false,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(GRANTED_RESPONSE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("iam_troubleshoot handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iam_troubleshoot", { accessTuple: { principal: 42 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iam_troubleshoot", { accessTuple: { principal: "user:bob@example.com" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
