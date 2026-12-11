import { describe, expect, test } from "bun:test";
import { ApiError, ChimeVoiceClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const OPERATION_COUNT = 93;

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

const voiceConnectorId = "abcdef12-3456-7890-abcd-ef1234567890";
const phoneNumberId = "12345678-1234-1234-1234-123456789012";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_COUNT);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    expect(keys).toContain("POST /voice-connectors/{voiceConnectorId}#operation=associate-phone-numbers");
    expect(keys).toContain(
      "GET /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}#isCaller"
    );
    expect(keys).toContain("POST /tags#operation=untag-resource");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ChimeVoiceClient", () => {
  test("createVoiceConnector posts JSON to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ VoiceConnector: { VoiceConnectorId: voiceConnectorId } }, 201));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.createVoiceConnector({ Name: "connector", RequireEncryption: true });
    expect(result.VoiceConnector?.VoiceConnectorId).toBe(voiceConnectorId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://voice-chime.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/voice-connectors");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Name: "connector", RequireEncryption: true });
  });

  test("getVoiceConnector substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ VoiceConnector: { Name: "c" } }));
    const client = new ChimeVoiceClient({ fetch });
    const result = await client.getVoiceConnector({ voiceConnectorId: "a b/c" });
    expect(result.VoiceConnector?.Name).toBe("c");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/voice-connectors/a%20b%2Fc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("associate phone numbers sends the operation discriminator and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ PhoneNumberErrors: [] }));
    const client = new ChimeVoiceClient({ fetch });
    await client.associatePhoneNumbersWithVoiceConnector({
      voiceConnectorId,
      E164PhoneNumbers: ["+12065550100"],
      ForceAssociate: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/voice-connectors/${voiceConnectorId}`);
    expect(url.searchParams.get("operation")).toBe("associate-phone-numbers");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      E164PhoneNumbers: ["+12065550100"],
      ForceAssociate: true,
    });
  });

  test("listPhoneNumbers forwards filter and pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ PhoneNumbers: [], NextToken: "next" }));
    const client = new ChimeVoiceClient({ fetch });
    const result = await client.listPhoneNumbers({
      status: "Active",
      productType: "VoiceConnector",
      filterName: "VoiceConnectorId",
      filterValue: voiceConnectorId,
      maxResults: 10,
      nextToken: "cursor",
    });
    expect(result.NextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/phone-numbers");
    expect(url.searchParams.get("status")).toBe("Active");
    expect(url.searchParams.get("product-type")).toBe("VoiceConnector");
    expect(url.searchParams.get("filter-name")).toBe("VoiceConnectorId");
    expect(url.searchParams.get("filter-value")).toBe(voiceConnectorId);
    expect(url.searchParams.get("max-results")).toBe("10");
    expect(url.searchParams.get("next-token")).toBe("cursor");
    expect(url.searchParams.has("MaxResults")).toBe(false);
  });

  test("deletePhoneNumber sends DELETE and resolves with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ChimeVoiceClient({ fetch });
    await expect(client.deletePhoneNumber({ phoneNumberId })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/phone-numbers/${phoneNumberId}`);
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new ChimeVoiceClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/tags#arn", { arn: "arn:aws:chime:x" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/tags");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("arn")).toBe("arn:aws:chime:x");
    expect(() => new ChimeVoiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => ChimeVoiceClient.buildPath("/voice-connectors/{voiceConnectorId}", {})).toThrow(
      "Missing path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listVoiceConnectors()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ VoiceConnectors: [] })
    );
    const client = new ChimeVoiceClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVoiceConnectors()).resolves.toEqual({ VoiceConnectors: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 482));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 3 });
    const error = await client.getVoiceConnector({ voiceConnectorId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ChimeVoiceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVoiceConnectors().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChimeVoiceClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listVoiceConnectors({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_COUNT);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/voice-connectors") && calls.length === 1
        ? json({ VoiceConnector: { VoiceConnectorId: voiceConnectorId } }, 201)
        : json({ VoiceConnector: { Name: "connector" } })
    );
    const tools = createMcpTools(new ChimeVoiceClient({ fetch }));
    const create = tools.find((entry) => entry.name === "create_voice_connector");
    const get = tools.find((entry) => entry.name === "get_voice_connector");
    if (!create || !get) {
      throw new Error("MCP tools missing");
    }
    const created = await create.handler({ Name: "connector", RequireEncryption: true });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual({
      VoiceConnector: { VoiceConnectorId: voiceConnectorId },
    });
    const fetched = await get.handler({ voiceConnectorId });
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual({ VoiceConnector: { Name: "connector" } });
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 484));
    const server = createMcpServer(new ChimeVoiceClient({ fetch }));
    const invalid = await server.callTool("get_voice_connector", { voiceConnectorId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_voice_connector", { voiceConnectorId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("484:")).toBe(true);
  });

  test("proxy session tool wires the nested geo match parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ProxySession: { ProxySessionId: "ps-1" } }, 201));
    const server = createMcpServer(new ChimeVoiceClient({ fetch }));
    const result = await server.callTool("create_proxy_session", {
      voiceConnectorId,
      ParticipantPhoneNumbers: ["+12065550100", "+12065550101"],
      Capabilities: ["Voice", "SMS"],
      ExpiryMinutes: 60,
      GeoMatchLevel: "AreaCode",
      GeoMatchParams: { Country: "US", AreaCode: "206" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ ProxySession: { ProxySessionId: "ps-1" } });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ParticipantPhoneNumbers: ["+12065550100", "+12065550101"],
      Capabilities: ["Voice", "SMS"],
      ExpiryMinutes: 60,
      GeoMatchLevel: "AreaCode",
      GeoMatchParams: { Country: "US", AreaCode: "206" },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ChimeVoiceClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATION_COUNT);
  });
});
