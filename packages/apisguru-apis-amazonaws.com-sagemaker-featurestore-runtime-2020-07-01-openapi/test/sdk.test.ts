import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FeatureRecord,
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

const record: FeatureRecord = [
  { FeatureName: "user_id", ValueAsString: "42" },
  { FeatureName: "score", ValueAsString: "0.9" },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /BatchGetRecord",
      "DELETE /FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString&EventTime",
      "GET /FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString",
      "PUT /FeatureGroup/{FeatureGroupName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("defaults to the us-east-1 regional endpoint and honours the region option", () => {
    expect(new OrchidClient().baseUrl).toBe(
      "https://featurestore-runtime.sagemaker.us-east-1.amazonaws.com"
    );
    expect(createClient({ region: "eu-west-1" }).baseUrl).toBe(
      "https://featurestore-runtime.sagemaker.eu-west-1.amazonaws.com"
    );
  });
});

describe("OrchidClient", () => {
  test("getRecord encodes the feature group and repeats FeatureName query params", async () => {
    const payload = { Record: record, ExpiresAt: "2025-01-01T00:00:00Z" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getRecord({
      FeatureGroupName: "users group",
      RecordIdentifierValueAsString: "42",
      FeatureName: ["user_id", "score"],
      ExpirationTimeResponse: "Enabled",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/FeatureGroup/users%20group");
    expect(url.searchParams.get("RecordIdentifierValueAsString")).toBe("42");
    expect(url.searchParams.getAll("FeatureName")).toEqual(["user_id", "score"]);
    expect(url.searchParams.get("ExpirationTimeResponse")).toBe("Enabled");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("putRecord sends the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.putRecord(
      { FeatureGroupName: "users" },
      { Record: record, TargetStores: ["OnlineStore"], TtlDuration: { Unit: "Days", Value: 3 } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Record: record,
      TargetStores: ["OnlineStore"],
      TtlDuration: { Unit: "Days", Value: 3 },
    });
  });

  test("batchGetRecord posts identifiers and decodes the response", async () => {
    const payload = {
      Records: [
        { FeatureGroupName: "users", RecordIdentifierValueAsString: "42", Record: record },
      ],
      Errors: [],
      UnprocessedIdentifiers: [],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.batchGetRecord({
      Identifiers: [{ FeatureGroupName: "users", RecordIdentifiersValueAsString: ["42"] }],
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/BatchGetRecord");
    expect(calls[0]?.method).toBe("POST");
  });

  test("deleteRecord sends every query parameter and resolves undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteRecord({
        FeatureGroupName: "users",
        RecordIdentifierValueAsString: "42",
        EventTime: "2025-01-01T00:00:00Z",
        TargetStores: ["OnlineStore", "OfflineStore"],
        DeletionMode: "HardDelete",
      })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/FeatureGroup/users");
    expect(url.searchParams.getAll("TargetStores")).toEqual(["OnlineStore", "OfflineStore"]);
    expect(url.searchParams.get("DeletionMode")).toBe("HardDelete");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Record: record })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getRecord({ FeatureGroupName: "users", RecordIdentifierValueAsString: "42" })
    ).resolves.toEqual({ Record: record });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getRecord({ FeatureGroupName: "users", RecordIdentifierValueAsString: "42" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.putRecord({ FeatureGroupName: "users" }, { Record: record })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getRecord({ FeatureGroupName: "users", RecordIdentifierValueAsString: "42" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: yes" } });
    await expect(
      client.getRecord({ FeatureGroupName: "users", RecordIdentifierValueAsString: "42" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/BatchGetRecord")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getRecord(
        { FeatureGroupName: "users", RecordIdentifierValueAsString: "42" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /BatchGetRecord",
      "DELETE /FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString&EventTime",
      "GET /FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString",
      "PUT /FeatureGroup/{FeatureGroupName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_record handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Record: record }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_record");
    if (!tool) {
      throw new Error("get_record tool missing");
    }
    const result = await tool.handler({ FeatureGroupName: "users", RecordIdentifierValueAsString: "42" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ Record: record });
  });

  test("put_record validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("put_record", { FeatureGroupName: "users", Record: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("put_record", { FeatureGroupName: "users", Record: record });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("delete_record and batch_get_record handlers reach the wire", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/BatchGetRecord"
        ? json({ Records: [], Errors: [], UnprocessedIdentifiers: [] })
        : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_record", {
      FeatureGroupName: "users",
      RecordIdentifierValueAsString: "42",
      EventTime: "2025-01-01T00:00:00Z",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const batch = await server.callTool("batch_get_record", {
      Identifiers: [{ FeatureGroupName: "users", RecordIdentifiersValueAsString: ["42"] }],
    });
    expect(batch.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
