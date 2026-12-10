import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CompanyClient,
  SDK_ENDPOINTS,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const overview = {
  companyId: "5560123456",
  companyName: "Example AB",
  town: "Stockholm",
  statusCode: "1",
};

const multiOverview = {
  companies: [overview],
  responseInfo: { hitCount: 1, requestCount: 1, noMatchIds: [] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /company-board-members",
      "POST /company-board-members",
      "GET /company-credit-decision",
      "GET /company-economy-overview",
      "POST /company-economy-overview",
      "POST /company-event",
      "GET /company-overview",
      "POST /company-overview",
      "GET /company-signatory",
      "POST /company-signatory",
      "GET /company-simple-search",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CompanyClient", () => {
  test("getCompanyOverview sends query parameters and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(overview));
    const client = new CompanyClient({ fetch, accessToken: "token-123" });
    const result = await client.getCompanyOverview({ countryCode: "se", companyId: "5560123456" });
    expect(result.companyName).toBe("Example AB");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.roaring.io");
    expect(url.pathname).toBe("/company/1.0/company-overview");
    expect(url.searchParams.get("countryCode")).toBe("SE");
    expect(url.searchParams.get("companyId")).toBe("5560123456");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postCompanyOverview posts the lookup body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(multiOverview));
    const client = createClient({ fetch });
    const result = await client.postCompanyOverview(
      { companyIds: ["5560123456", "5560123457"] },
      { countryCode: "SE" }
    );
    expect(result.responseInfo?.hitCount).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      companyIds: ["5560123456", "5560123457"],
    });
    await expect(
      client.postCompanyOverview({ companyIds: [] }, { countryCode: "SE" })
    ).rejects.toThrow("at least one company id");
  });

  test("credit decision requires a template and rejects bad ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ companyId: "5560123456", statusCode: "OK" }));
    const client = new CompanyClient({ fetch });
    const decision = await client.getCompanyCreditDecision({
      countryCode: "SE",
      companyId: "5560123456",
      template: "default",
    });
    expect(decision.statusCode).toBe("OK");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("template")).toBe("default");
    await expect(
      client.getCompanyCreditDecision({ countryCode: "SE", companyId: "5560123456", template: " " })
    ).rejects.toThrow("template must not be empty");
    await expect(
      client.getCompanyOverview({ countryCode: "SWE", companyId: "5560123456" })
    ).rejects.toThrow("Invalid country code");
    await expect(
      client.getCompanyOverview({ countryCode: "SE", companyId: "a/b" })
    ).rejects.toThrow("Invalid company id");
  });

  test("event, signatory, board member and economy endpoints decode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/company-event")) {
        return json({ responses: [{ companyId: "5560123456", code: "CH", dataSet: ["overview"] }] });
      }
      if (url.pathname.endsWith("/company-signatory")) {
        return json({ companyId: "5560123456", companySignatory: "A. Andersson" });
      }
      if (url.pathname.endsWith("/company-board-members")) {
        return json({ companyId: "5560123456", boardMembers: [{ fullName: "B. Bertsson" }] });
      }
      return json({ companyId: "5560123456", netTurnover: "1000000" });
    });
    const client = new CompanyClient({ fetch });

    const events = await client.postCompanyEvent(
      { requests: [{ companyId: "5560123456", date: "2024-01-01" }] },
      { countryCode: "SE" }
    );
    expect(events.responses?.[0]?.code).toBe("CH");

    const signatory = await client.getCompanySignatory({
      countryCode: "SE",
      companyId: "5560123456",
    });
    expect(signatory.companySignatory).toBe("A. Andersson");

    const board = await client.getCompanyBoardMembers({
      countryCode: "SE",
      companyId: "5560123456",
    });
    expect(board.boardMembers?.[0]?.fullName).toBe("B. Bertsson");

    const economy = await client.getCompanyEconomyOverview({
      countryCode: "SE",
      companyId: "5560123456",
    });
    expect(economy.netTurnover).toBe("1000000");

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /company/1.0/company-event",
      "GET /company/1.0/company-signatory",
      "GET /company/1.0/company-board-members",
      "GET /company/1.0/company-economy-overview",
    ]);
  });

  test("simple search forwards optional filters and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new CompanyClient({ fetch });
    const result = await client.getCompanySimpleSearch({
      countryCode: "SE",
      companyName: "Example",
      town: "Stockholm",
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/company/1.0/company-simple-search");
    expect(url.searchParams.get("companyName")).toBe("Example");
    expect(url.searchParams.get("town")).toBe("Stockholm");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(overview)
    );
    const client = new CompanyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getCompanyOverview({ countryCode: "SE", companyId: "5560123456" })
    ).resolves.toEqual(overview);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new CompanyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const failure = await client
      .getCompanyOverview({ countryCode: "SE", companyId: "5560123456" })
      .catch((err: unknown) => err);
    expect(failure instanceof ApiError).toBe(true);
    if (failure instanceof ApiError) {
      expect(failure.status).toBe(503);
      expect(failure.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new CompanyClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(
      client.getCompanyOverview({ countryCode: "SE", companyId: "5560123456" })
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const lenient = new CompanyClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(
      lenient.getCompanyOverview({ countryCode: "SE", companyId: "5560123456" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, normalizes the base path and filters empty query values", () => {
    expect(() =>
      new CompanyClient({ baseUrl: "ftp://example.test" }).buildUrl("/company-overview")
    ).toThrow("Unsupported protocol");
    const client = new CompanyClient({ baseUrl: "https://example.test/company/1.0/" });
    expect(client.buildUrl("/company-overview").toString()).toBe(
      "https://example.test/company/1.0/company-overview"
    );
    expect(
      client.buildUrl("/company-overview", {}, { countryCode: "SE", skip: "" }).toString()
    ).toBe("https://example.test/company/1.0/company-overview?countryCode=SE");
  });

  test("rejects CRLF header injection", async () => {
    const injected = new CompanyClient({
      fetch: mockFetch(() => json(overview)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.getCompanyOverview({ countryCode: "SE", companyId: "5560123456" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new CompanyClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.getCompanyOverview(
        { countryCode: "SE", companyId: "5560123456" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_company_overview handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(overview));
    const tools = createMcpTools(new CompanyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_company_overview");
    if (!tool) {
      throw new Error("get_company_overview tool missing");
    }
    const result = await tool.handler({ countryCode: "SE", companyId: "5560123456" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").companyName).toBe("Example AB");
    expect(calls).toHaveLength(1);
  });

  test("invalid input never reaches the network and HTTP failures become tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new CompanyClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_company_overview", { countryCode: "SE" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_company_overview", {
      countryCode: "SE",
      companyId: "5560123456",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post_company_event and post_company_signatory handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/company-event")
        ? json({ responses: [{ companyId: "5560123456", code: "CH" }] })
        : json({ companies: [{ companyId: "5560123456" }], responseInfo: { hitCount: 1 } })
    );
    const server = createMcpServer(new CompanyClient({ fetch }));
    const events = await server.callTool("post_company_event", {
      countryCode: "SE",
      requests: [{ companyId: "5560123456", date: "2024-01-01" }],
    });
    expect(events.isError).toBeUndefined();
    expect(JSON.parse(events.content[0]?.text ?? "{}").responses[0].code).toBe("CH");
    const signatories = await server.callTool("post_company_signatory", {
      countryCode: "SE",
      body: { companyIds: ["5560123456"] },
    });
    expect(JSON.parse(signatories.content[0]?.text ?? "{}").responseInfo.hitCount).toBe(1);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CompanyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-roaring.io-1.0-swagger");
    expect(server.version).toBe("1.0");
  });
});
