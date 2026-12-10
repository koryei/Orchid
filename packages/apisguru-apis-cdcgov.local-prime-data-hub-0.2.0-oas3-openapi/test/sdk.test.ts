import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Organization,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const organization: Organization = {
  name: "az-phd",
  description: "Arizona PHD",
  jurisdiction: "State",
  stateCode: "AZ",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("POST /reports");
    expect(keys).toContain("HEAD /settings/organizations");
    expect(keys).toContain("DELETE /settings/organizations/{organizationName}/receivers/{receiverName}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postReport sends CSV body with client, option, default and routeTo query params", async () => {
    const report = { id: "abc-123", reportItemCount: 2, destinationCount: 1 };
    const { fetch, calls } = mockFetch(() => json(report, 201));
    const client = createClient({ fetch, apiKey: "hub-key" });
    const result = await client.postReport({
      client: "simple_report",
      body: "header1,header2\nvalue1,value2",
      option: "ValidatePayload",
      default: ["processing_mode_code:D"],
      routeTo: ["fl-phd.elr", "fl-phd.download"],
    });
    expect(result).toEqual(report);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://reportstream.cdc.gov");
    expect(url.pathname).toBe("/reports");
    expect(url.searchParams.get("client")).toBe("simple_report");
    expect(url.searchParams.get("option")).toBe("ValidatePayload");
    expect(url.searchParams.get("default")).toBe("processing_mode_code:D");
    expect(url.searchParams.get("routeTo")).toBe("fl-phd.elr,fl-phd.download");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/csv");
    expect(calls[0]?.headers.get("x-functions-key")).toBe("hub-key");
    expect(calls[0]?.body).toBe("header1,header2\nvalue1,value2");
  });

  test("getOrganizations returns the array and sends bearer auth when a token is set", async () => {
    const { fetch, calls } = mockFetch(() => json([organization]));
    const client = new OrchidClient({ fetch, accessToken: "oauth-token" });
    const orgs = await client.getOrganizations();
    expect(orgs).toEqual([organization]);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://reportstream.cdc.gov/settings/organizations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("headOrganizations issues HEAD and exposes Last-Modified metadata", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 200,
          headers: { "Last-Modified": "Wed, 21 Oct 2015 07:28:00 GMT" },
        })
    );
    const client = new OrchidClient({ fetch });
    const meta = await client.headOrganizations();
    expect(calls[0]?.method).toBe("HEAD");
    expect(meta.status).toBe(200);
    expect(meta.lastModified).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(meta.headers.get("Last-Modified")).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
  });

  test("organization CRUD encodes path params and serializes JSON bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/receivers") || url.pathname.endsWith("/senders")) {
        return json([]);
      }
      return json(organization);
    });
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });

    await client.getOrganization("az phd");
    await client.putOrganization("az-phd", organization);
    await client.deleteOrganization("az-phd");
    await client.getReceivers("az-phd");
    await client.getSenders("az-phd");

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /api/settings/organizations/az%20phd",
      "PUT /api/settings/organizations/az-phd",
      "DELETE /api/settings/organizations/az-phd",
      "GET /api/settings/organizations/az-phd/receivers",
      "GET /api/settings/organizations/az-phd/senders",
    ]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(organization);
  });

  test("receiver and sender endpoints hit the nested paths with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "elr", description: "d", topic: "covid-19" }));
    const client = new OrchidClient({ fetch });
    const receiver = { name: "az-phd.elr", description: "Arizona PHD ELR feed", topic: "covid-19" };
    const sender = {
      name: "simple_report.default",
      description: "Simple sender",
      topic: "covid-19",
      schema: "az-phd-covid-19",
      format: "CSV" as const,
    };

    await client.getReceiver("az-phd", "elr");
    await client.putReceiver("az-phd", "elr", receiver);
    await client.deleteReceiver("az-phd", "elr");
    await client.getSender("az-phd", "default");
    await client.putSender("az-phd", "default", sender);
    await client.deleteSender("az-phd", "default");

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /settings/organizations/az-phd/receivers/elr",
      "PUT /settings/organizations/az-phd/receivers/elr",
      "DELETE /settings/organizations/az-phd/receivers/elr",
      "GET /settings/organizations/az-phd/senders/default",
      "PUT /settings/organizations/az-phd/senders/default",
      "DELETE /settings/organizations/az-phd/senders/default",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(receiver);
    expect(JSON.parse(calls[4]?.body ?? "{}")).toEqual(sender);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([organization])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrganizations()).resolves.toEqual([organization]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSenders("az-phd").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOrganization("az-phd")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOrganizations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOrganizations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/reports")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json([organization]));
    const client = new OrchidClient({ fetch, apiKey: "bad\r\nkey", maxRetries: 0 });
    await expect(client.getOrganizations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_organizations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([organization]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_organizations");
    if (!tool) {
      throw new Error("get_organizations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([organization]);
  });

  test("post_report handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("post_report", { client: "simple_report" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_report", { client: "simple_report", body: "a,b\n1,2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("put_receiver handler forwards the parsed payload to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "az-phd.elr", description: "d", topic: "covid-19" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("put_receiver", {
      organizationName: "az-phd",
      receiverName: "elr",
      receiver: { name: "az-phd.elr", description: "Arizona PHD ELR feed", topic: "covid-19" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/settings/organizations/az-phd/receivers/elr");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});
