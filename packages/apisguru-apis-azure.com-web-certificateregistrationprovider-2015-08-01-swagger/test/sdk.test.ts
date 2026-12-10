import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const OPERATIONS_PAYLOAD: OperationListResult = {
  value: [
    {
      name: "Microsoft.CertificateRegistration/certificateOrders/Write",
      origin: "user,system",
      display: {
        provider: "Microsoft Certificates",
        resource: "AppServiceCertificate",
        operation: "Add or Update AppServiceCertificate",
        description: "Add a new certificateOrder or update an existing one",
      },
    },
    {
      name: "Microsoft.CertificateRegistration/register/action",
      origin: "user,system",
      display: {
        provider: "Microsoft Certificates",
        resource: "Microsoft Certificates resource provider",
        operation: "Register Microsoft Certificates resource provider",
        description: "Register the Microsoft Certificates resource provider for the subscription",
      },
      properties: {
        serviceSpecification: {
          metricSpecifications: [
            {
              name: "CertificateOrders",
              displayName: "Certificate Orders",
              unit: "Count",
              aggregationType: "Total",
              fillGapWithZero: false,
              dimensions: [{ name: "ResourceId", displayName: "Resource Id" }],
              availabilities: [{ timeGrain: "PT1M", blobDuration: "P1D" }],
            },
          ],
        },
      },
    },
  ],
  nextLink:
    "https://management.azure.com/providers/Microsoft.CertificateRegistration/operations?page=2",
};

const OPERATIONS_PATH = "/providers/Microsoft.CertificateRegistration/operations";
const LIST_TOOL = "certificate_registration_provider_list_operations";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${OPERATIONS_PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CertificateRegistrationProvider_ListOperations");
  });
});

describe("OrchidClient", () => {
  test("listOperations decodes the operation collection and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();

    expect(result.value).toHaveLength(2);
    expect(result.nextLink).toContain("page=2");
    expect(result.value[0]?.display?.provider).toBe("Microsoft Certificates");
    expect(result.value[1]?.properties?.serviceSpecification?.metricSpecifications?.[0]?.unit).toBe(
      "Count"
    );
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations forwards a custom api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiKey: "token-value" });
    const result = await client.listOperations({ apiVersion: "2020-01-01" });

    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("honours a custom base URL without trailing slash duplication", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listOperations();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/arm${OPERATIONS_PATH}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(OPERATIONS_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listOperations();
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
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
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and pins hostile paths to the base origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(OPERATIONS_PATH)).toThrow("Unsupported protocol");
    const traversal = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const hostile = traversal.buildUrl("//evil.test/steal");
    expect(hostile.origin).toBe("https://management.azure.com");
    expect(hostile.host).toBe("management.azure.com");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${OPERATIONS_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === LIST_TOOL);
    if (!tool) {
      throw new Error("list operations tool missing");
    }
    const result = await tool.handler({ apiVersion: API_VERSION });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as OperationListResult;
    expect(parsed.value).toHaveLength(2);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool(LIST_TOOL, { apiVersion: 5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(LIST_TOOL, {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
