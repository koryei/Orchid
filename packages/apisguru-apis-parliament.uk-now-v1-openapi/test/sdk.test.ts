import { describe, expect, test } from "bun:test";
import {
  AnnunciatorClient,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetCurrentMessageInput,
  GetMessageAfterDateInput,
  MCP_TOOLS,
  createGetCurrentMessageTool,
  createGetMessageAfterDateTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SAMPLE_MESSAGE = {
  id: 12345,
  annunciatorType: "CommonsMain",
  annunciatorDisabled: false,
  isSecurityOverride: false,
  publishTime: "2024-05-01T11:59:30Z",
  showCommonsBell: true,
  showLordsBell: false,
  slides: [
    {
      id: 1,
      type: "Debate",
      carouselOrder: 1,
      carouselDisplaySeconds: 15,
      slideTime: "2024-05-01T11:59:00Z",
      speakerTime: "2024-05-01T11:58:00Z",
      soundToPlay: "NewSlide",
      lines: [
        {
          id: 11,
          displayOrder: 1,
          content: "Oral questions",
          contentType: "Generic",
          style: "Text100",
          horizontalAlignment: "Centre",
          verticalAlignment: "Top",
          forceCapitalisation: false,
          contentUrl: "https://members.parliament.uk/member/1",
          contentAdditionalJson: "{}",
          member: {
            id: 1,
            nameListAs: "Smith, Jane",
            nameDisplayAs: "Jane Smith",
            nameFullTitle: "Jane Smith MP",
            nameAddressAs: "Jane Smith",
            thumbnailUrl: "https://example.test/thumb.jpg",
            latestParty: { id: 4, name: "Labour", backgroundColour: "#E4003B" },
            latestHouseMembership: { membershipFrom: "Bristol West" },
          },
        },
      ],
    },
  ],
  scrollingMessages: [
    {
      id: 7,
      content: "Division in the Commons",
      alertType: "Alert",
      displayFrom: "2024-05-01T11:00:00Z",
      displayTo: "2024-05-01T12:00:00Z",
      verticalAlignment: "Bottom",
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both annunciator operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /api/Message/message/{annunciator}/current");
    expect(keys).toContain("GET /api/Message/message/{annunciator}/{date}");
  });

  test("MCP_TOOLS covers both annunciator operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_current_message")?.path).toBe("/api/Message/message/{annunciator}/current");
    expect(findTool("get_message_after_date")?.path).toBe("/api/Message/message/{annunciator}/{date}");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://now-api.parliament.uk");
  });
});

describe("AnnunciatorClient", () => {
  test("fetches the current message for an annunciator", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCurrentMessage({ annunciator: "CommonsMain" });

    expect(result.annunciatorType).toBe("CommonsMain");
    expect(result.slides?.[0]?.type).toBe("Debate");

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/api/Message/message/CommonsMain/current`);
    expect(call?.headers.get("accept")).toBe("application/json");
  });

  test("fetches the most recent message after a date-time", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = new AnnunciatorClient({ fetch: mock.fetch });
    const result = await client.getMessageAfterDate({
      annunciator: "LordsMain",
      date: "2024-05-01T12:00:00Z",
    });

    expect(result.scrollingMessages?.[0]?.alertType).toBe("Alert");
    expect(mock.calls[0]?.url).toBe(
      `${DEFAULT_BASE_URL}/api/Message/message/LordsMain/${encodeURIComponent("2024-05-01T12:00:00Z")}`
    );
  });

  test("parses the nested slides and membership payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCurrentMessage({ annunciator: "CommonsMain" });

    const line = result.slides?.[0]?.lines?.[0];
    expect(line?.member?.latestParty?.name).toBe("Labour");
    expect(line?.member?.latestHouseMembership?.membershipFrom).toBe("Bristol West");
    expect(result.slides?.[0]?.soundToPlay).toBe("NewSlide");
    expect(result.publishTime).toBe("2024-05-01T11:59:30Z");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_MESSAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCurrentMessage({ annunciator: "CommonsMain" });

    expect(result.id).toBe(12345);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 then 502 before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse(SAMPLE_MESSAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getMessageAfterDate({
      annunciator: "CommonsMain",
      date: "2024-05-01T00:00:00Z",
    });

    expect(result.id).toBe(12345);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .getCurrentMessage({ annunciator: "LordsMain" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on 400 for a malformed date", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad date" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getMessageAfterDate({ annunciator: "CommonsMain", date: "2024-05-01T00:00:00Z" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCurrentMessage({ annunciator: "CommonsMain" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects an unsupported annunciator before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getCurrentMessage({ annunciator: "CommitteeMain" as "CommonsMain" })
    ).rejects.toThrow("Unsupported annunciator");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unparseable date before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getMessageAfterDate({ annunciator: "CommonsMain", date: "not-a-date" })
    ).rejects.toThrow("Invalid date-time");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "abc\r\nX-Injected: 1" },
      baseDelayMs: 1,
    });

    await expect(client.getCurrentMessage({ annunciator: "CommonsMain" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("joins a configured base path with the operation path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/now/" });

    await expect(client.getCurrentMessage({ annunciator: "CommonsMain" })).resolves.toBeDefined();
    expect(mock.calls[0]?.url).toBe("https://example.test/now/api/Message/message/CommonsMain/current");
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(client.getCurrentMessage({ annunciator: "CommonsMain" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_current_message handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const tool = createGetCurrentMessageTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ annunciator: "CommonsMain" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.annunciatorType).toBe("CommonsMain");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/api/Message/message/CommonsMain/current`);
  });

  test("get_message_after_date handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_MESSAGE)]);
    const tool = createGetMessageAfterDateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      annunciator: "LordsMain",
      date: "2024-05-01T12:00:00Z",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.id).toBe(12345);
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject unknown annunciators and bad dates", () => {
    expect(GetCurrentMessageInput.safeParse({ annunciator: "CommitteeMain" }).success).toBe(false);
    expect(
      GetMessageAfterDateInput.safeParse({ annunciator: "CommonsMain", date: "yesterday" }).success
    ).toBe(false);
  });

  test("schemas reject unknown properties", () => {
    expect(GetCurrentMessageInput.safeParse({ annunciator: "CommonsMain", extra: true }).success).toBe(
      false
    );
  });

  test("get_current_message handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const tool = createGetCurrentMessageTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler({ annunciator: "LordsMain" })).rejects.toBeInstanceOf(ApiError);
  });
});
