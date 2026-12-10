import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

const SPEC_PATH = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi.json"
);

/** Sandbox prefix of the first server declared by the OpenAPI document. */
const BASE_PATH = "/cm";

interface SpecDocument {
  paths: Record<string, Record<string, { operationId?: string }>>;
}

function specEndpoints(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as SpecDocument;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      if (ops[m]) {
        keys.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return keys.sort();
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const bodyText = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: bodyText === undefined ? undefined : JSON.parse(bodyText),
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

const NONCE = "499a5a4a-7dda-4f20-9b67-e24589627061";
const STAMP = "2024-01-02T03:04:05.678Z";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations exactly", () => {
    const sdk = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdk).toEqual(specEndpoints());
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS).toHaveLength(22);
  });
});

describe("OrchidClient", () => {
  test("heartbeat performs a GET against the sandbox server without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "UP", timestamp: STAMP, error: { code: 1000, message: "ok" } })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.heartbeat();
    expect(response.status).toBe("UP");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/cm/v0.5/heartbeat");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("usersAuthInit posts the JSON envelope with the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch, accessToken: "Bearer abc.def" });
    const body = {
      requestId: NONCE,
      timestamp: STAMP,
      query: { id: "hinapatel@ndhm", purpose: "KYC_AND_LINK", requester: { id: "100005", type: "HIP" } },
    };
    await client.usersAuthInit(body);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/cm/v0.5/users/auth/init");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc.def");
    expect(calls[0]?.body).toEqual(body);
  });

  test("consentRequestsStatus returns void for an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.consentRequestsStatus({
      consentRequestId: NONCE,
      requestId: NONCE,
      timestamp: STAMP,
    });
    expect(result).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/cm/v0.5/consent-requests/status");
  });

  test("every POST operation targets its declared path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      if (endpoint.method !== "POST") {
        continue;
      }
      const fn = (client as unknown as Record<string, (body: Record<string, unknown>) => Promise<void>>)[
        endpoint.operationId
      ];
      expect(typeof fn).toBe("function");
      await fn?.call(client, { requestId: NONCE, timestamp: STAMP });
    }
    const postCalls = calls.filter((call) => call.method === "POST");
    expect(postCalls).toHaveLength(21);
    expect(postCalls.map((call) => new URL(call.url).pathname).sort()).toEqual(
      SDK_ENDPOINTS.filter((entry) => entry.method === "POST")
        .map((entry) => `${BASE_PATH}${entry.path}`)
        .sort()
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: 1000, message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ status: "UP" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.heartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 1000, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.heartbeat().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 1000, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 10001, message: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.consentsFetch({ consentId: NONCE })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.heartbeat()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.heartbeat({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v0.5/heartbeat")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.heartbeat()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(specEndpoints());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("heartbeat tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "heartbeat");
    if (!tool) {
      throw new Error("heartbeat tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"UP"}');
  });

  test("consent_requests_status validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("consent_requests_status", { requestId: NONCE });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("consent_requests_status", {
      requestId: NONCE,
      timestamp: STAMP,
      consentRequestId: NONCE,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toEqual({ requestId: NONCE, timestamp: STAMP, consentRequestId: NONCE });
  });

  test("users_auth_init handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 1000, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("users_auth_init", {
      requestId: NONCE,
      timestamp: STAMP,
      query: { id: "hinapatel@ndhm", purpose: "LINK", requester: { id: "100005", type: "HIU" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result while listTools is complete", async () => {
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(specEndpoints().length);
  });
});
