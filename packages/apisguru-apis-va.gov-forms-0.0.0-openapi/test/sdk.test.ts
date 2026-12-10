import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FormsIndexResponse,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const indexPayload: FormsIndexResponse = {
  data: [
    {
      id: "5403",
      type: "va_form",
      attributes: {
        form_name: "10-10EZ",
        title: "Instructions and Enrollment Application for Health Benefits",
        url: "https://www.va.gov/vaforms/medical/pdf/10-10EZ-fillable.pdf",
        language: "en",
        pages: 5,
        valid_pdf: true,
        benefit_categories: [{ name: "Health care", description: "VA health care" }],
        related_forms: ["10-10EZR"],
        last_sha256_change: "2019-05-30",
      },
    },
  ],
};

const showPayload = {
  data: {
    id: "10-10-EZ",
    type: "va_form",
    attributes: {
      form_name: "10-10EZ",
      title: "Instructions and Enrollment Application for Health Benefits",
      url: "https://www.va.gov/vaforms/medical/pdf/10-10EZ-fillable.pdf",
      pages: 5,
      valid_pdf: true,
      versions: [
        {
          revision_on: "2012-01-01",
          sha256: "5fe171299ece147e8b456961a38e17f1391026f26e9e170229317bc95d9827b7",
        },
      ],
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /forms",
      "GET /forms/{form_name}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["findForms", "findFormByFormName"]);
  });
});

describe("OrchidClient", () => {
  test("findForms hits /forms without query params when none are given", async () => {
    const { fetch, calls } = mockFetch(() => json(indexPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.findForms();
    expect(result.data[0]?.attributes.form_name).toBe("10-10EZ");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/forms`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("findForms forwards the query filter and the apikey header", async () => {
    const { fetch, calls } = mockFetch(() => json(indexPayload));
    const client = createClient({ fetch, apiKey: "sandbox-key" });
    await client.findForms({ query: "10-10EZ" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/services/va_forms/v0/forms");
    expect(url.searchParams.get("query")).toBe("10-10EZ");
    expect(calls[0]?.headers.get("apikey")).toBe("sandbox-key");
  });

  test("findFormByFormName encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(showPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox-api.va.gov/services/va_forms/v0/" });
    const result = await client.findFormByFormName({ form_name: "10-10EZ" });
    expect(result.data.attributes.versions?.[0]?.revision_on).toBe("2012-01-01");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sandbox-api.va.gov");
    expect(url.pathname).toBe("/services/va_forms/v0/forms/10-10EZ");
  });

  test("findFormByFormName rejects an empty form name without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(showPayload));
    const client = new OrchidClient({ fetch });
    await expect(client.findFormByFormName({ form_name: "" })).rejects.toThrow("form_name is required");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "API rate limit exceeded" }, 429, { "Retry-After": "0" })
        : json(indexPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.findForms()).resolves.toEqual(indexPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.findForms().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Invalid authentication credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.findForms()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.findFormByFormName({ form_name: "10-10EZ" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.findForms({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks header injection, SSRF origins and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/forms")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => json(indexPayload));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(crlf.findForms()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);

    const keyCrlf = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1", maxRetries: 0 });
    await expect(keyCrlf.findForms()).rejects.toThrow("Invalid CRLF sequence in header value");

    const traversal = new OrchidClient({ fetch });
    const url = traversal.buildUrl("/forms/../admin");
    expect(url.pathname).toBe("/services/va_forms/v0/admin");
    expect(url.origin).toBe("https://api.va.gov");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /forms",
      "GET /forms/{form_name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("find_forms handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(indexPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "find_forms");
    if (!tool) {
      throw new Error("find_forms tool missing");
    }
    const result = await tool.handler({ query: "health" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("query")).toBe("health");
  });

  test("find_form_by_form_name handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/forms/00-0000")
        ? json({ errors: [{ message: "Form not found" }] }, 404)
        : json(showPayload)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("find_form_by_form_name", { form_name: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("find_form_by_form_name", { form_name: "10-10EZ" });
    expect(ok.isError).toBeUndefined();
    const failure = await server.callTool("find_form_by_form_name", { form_name: "00-0000" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(indexPayload)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
