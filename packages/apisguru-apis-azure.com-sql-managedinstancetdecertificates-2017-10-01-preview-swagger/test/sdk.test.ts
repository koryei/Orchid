import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  TDE_CERTIFICATES_PATH,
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

const pathParams = {
  subscriptionId: "00000000-0000-0000-0000-000000000001",
  resourceGroupName: "rg-test",
  managedInstanceName: "mi-test",
};

const expectedPath =
  "/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/rg-test/providers/Microsoft.Sql/managedInstances/mi-test/tdeCertificates";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `POST ${TDE_CERTIFICATES_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("posts the certificate body to the expanded path with the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tde", type: "Microsoft.Sql/managedInstances/tdeCertificates" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const body = { properties: { privateBlob: "BASE64BLOB", certPassword: "pw" } };
    const result = await client.createManagedInstanceTdeCertificate({ ...pathParams, body });

    expect(result?.name).toBe("tde");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(expectedPath);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("accepts an api-version override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.createManagedInstanceTdeCertificate({
      ...pathParams,
      apiVersion: "2099-01-01",
      body: { properties: { privateBlob: "BLOB" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/arm${expectedPath}`);
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("returns undefined for an empty 202 accepted response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.createManagedInstanceTdeCertificate({
      ...pathParams,
      body: { properties: { privateBlob: "BLOB" } },
    });
    expect(result).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createManagedInstanceTdeCertificate({
      ...pathParams,
      body: { properties: { privateBlob: "BLOB" } },
    });
    expect(result?.name).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .createManagedInstanceTdeCertificate({ ...pathParams, body: {} })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.createManagedInstanceTdeCertificate({ ...pathParams, body: {} })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.createManagedInstanceTdeCertificate({ ...pathParams, body: {} })
    ).rejects.toThrow("Malformed JSON response");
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
      client.createManagedInstanceTdeCertificate(
        { ...pathParams, body: {} },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() =>
      safe.expandPath(TDE_CERTIFICATES_PATH, { ...pathParams, resourceGroupName: "../escape" })
    ).toThrow("traversal blocked");
    expect(() =>
      safe.expandPath(TDE_CERTIFICATES_PATH, { ...pathParams, subscriptionId: "" })
    ).toThrow("must not be empty");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" } });
    await expect(
      client.createManagedInstanceTdeCertificate({ ...pathParams, body: {} })
    ).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `POST ${TDE_CERTIFICATES_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tde-cert" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({
      ...pathParams,
      certificate: { properties: { privateBlob: "BLOB", certPassword: "pw" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"tde-cert\"}");
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { privateBlob: "BLOB", certPassword: "pw" },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("managed_instance_tde_certificates_create", {
      ...pathParams,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_instance_tde_certificates_create", {
      ...pathParams,
      certificate: { properties: { privateBlob: "BLOB" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("managed_instance_tde_certificates_create");
  });
});
