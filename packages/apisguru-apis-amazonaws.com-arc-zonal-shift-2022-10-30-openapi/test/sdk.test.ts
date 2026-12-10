import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ZonalShiftClient,
  createClient,
  type FetchLike,
  type ZonalShift,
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

const zonalShiftId = "shift-abc-123";
const resourceIdentifier = "arn:aws:elasticloadbalancing:us-east-1:123456789012:loadbalancer/net/nlb/abc";
const shift: ZonalShift = {
  awayFrom: "us-east-1a",
  comment: "Bad deployment",
  expiryTime: "2024-01-02T00:00:00Z",
  resourceIdentifier,
  startTime: "2024-01-01T00:00:00Z",
  status: "ACTIVE",
  zonalShiftId,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /zonalshifts/{zonalShiftId}",
      "PATCH /zonalshifts/{zonalShiftId}",
      "GET /managedresources/{resourceIdentifier}",
      "GET /managedresources",
      "GET /zonalshifts",
      "POST /zonalshifts",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ZonalShiftClient", () => {
  test("startZonalShift posts the required body to /zonalshifts", async () => {
    const { fetch, calls } = mockFetch(() => json(shift, 201));
    const client = new ZonalShiftClient({ fetch });
    const result = await client.startZonalShift({
      awayFrom: "us-east-1a",
      comment: "Bad deployment",
      expiresIn: "2h",
      resourceIdentifier,
    });
    expect(result).toEqual(shift);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://arc-zonal-shift.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/zonalshifts");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      awayFrom: "us-east-1a",
      comment: "Bad deployment",
      expiresIn: "2h",
      resourceIdentifier,
    });
  });

  test("listZonalShifts sends query parameters and parses the response", async () => {
    const payload = { items: [shift], nextToken: "token-2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listZonalShifts({
      maxResults: 10,
      nextToken: "token-1",
      status: "ACTIVE",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://arc-zonal-shift.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/zonalshifts");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("token-1");
    expect(url.searchParams.get("status")).toBe("ACTIVE");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("listManagedResources omits undefined query values", async () => {
    const payload = { items: [{ arn: resourceIdentifier, availabilityZones: ["us-east-1a"], name: "nlb" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ZonalShiftClient({ fetch });
    const result = await client.listManagedResources();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/managedresources");
    expect(url.search).toBe("");
  });

  test("getManagedResource encodes the resource identifier in the path", async () => {
    const payload = {
      appliedWeights: { "us-east-1a": 0, "us-east-1b": 1 },
      arn: resourceIdentifier,
      name: "nlb",
      zonalShifts: [],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ZonalShiftClient({ fetch });
    const result = await client.getManagedResource({ resourceIdentifier });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/managedresources/${encodeURIComponent(resourceIdentifier)}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateZonalShift patches only the provided fields", async () => {
    const { fetch, calls } = mockFetch(() => json(shift));
    const client = new ZonalShiftClient({ fetch });
    const result = await client.updateZonalShift({ zonalShiftId, expiresIn: "3h" });
    expect(result).toEqual(shift);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/zonalshifts/${zonalShiftId}`);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ expiresIn: "3h" });
  });

  test("cancelZonalShift deletes the shift without a request body", async () => {
    const { fetch, calls } = mockFetch(() => json(shift));
    const client = new ZonalShiftClient({ fetch });
    const result = await client.cancelZonalShift({ zonalShiftId });
    expect(result).toEqual(shift);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/zonalshifts/${zonalShiftId}`);
  });

  test("merges constructor and per-call SigV4 headers", async () => {
    const { fetch, calls } = mockFetch(() => json(shift));
    const client = new ZonalShiftClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.cancelZonalShift({
      zonalShiftId,
      headers: { "X-Amz-Security-Token": "session-token" },
    });
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new ZonalShiftClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/zonalshifts/{zonalShiftId}", { zonalShiftId }, { status: "ACTIVE" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/zonalshifts/${zonalShiftId}`);
    expect(url.searchParams.get("status")).toBe("ACTIVE");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new ZonalShiftClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/zonalshifts")).toThrow("Unsupported protocol");
    const httpsClient = new ZonalShiftClient({ baseUrl: "https://example.test" });
    expect(() =>
      httpsClient.buildUrl("/zonalshifts/{zonalShiftId}", { zonalShiftId: "../../etc/passwd" })
    ).toThrow("Unsafe path parameter");
    expect(() => httpsClient.buildUrl("/zonalshifts/{zonalShiftId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(shift));
    const client = new ZonalShiftClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.cancelZonalShift({ zonalShiftId })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("validates parameters before sending anything", async () => {
    const { fetch, calls } = mockFetch(() => json(shift));
    const client = new ZonalShiftClient({ fetch });
    await expect(client.cancelZonalShift({ zonalShiftId: "short" })).rejects.toThrow(
      "zonalShiftId must be 6-36 characters"
    );
    await expect(
      client.cancelZonalShift({ zonalShiftId: "invalid id with spaces" })
    ).rejects.toThrow("must match");
    await expect(client.getManagedResource({ resourceIdentifier: "tiny" })).rejects.toThrow(
      "resourceIdentifier must be 8-1024 characters"
    );
    await expect(client.listZonalShifts({ maxResults: 500 })).rejects.toThrow("maxResults");
    await expect(
      client.startZonalShift({
        awayFrom: "us-east-1a",
        comment: "x",
        expiresIn: "2 days",
        resourceIdentifier,
      })
    ).rejects.toThrow("expiresIn");
    await expect(
      client.startZonalShift({
        awayFrom: "",
        comment: "x",
        expiresIn: "2h",
        resourceIdentifier,
      })
    ).rejects.toThrow("awayFrom is required");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(shift)
    );
    const client = new ZonalShiftClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelZonalShift({ zonalShiftId })).resolves.toEqual(shift);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ZonalShiftClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listZonalShifts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 482));
    const client = new ZonalShiftClient({ fetch, maxRetries: 3 });
    const error = await client.getManagedResource({ resourceIdentifier }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ZonalShiftClient({ fetch, maxRetries: 0 });
    await expect(client.listZonalShifts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ZonalShiftClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listZonalShifts({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "DELETE /zonalshifts/{zonalShiftId}",
      "PATCH /zonalshifts/{zonalShiftId}",
      "GET /managedresources/{resourceIdentifier}",
      "GET /managedresources",
      "GET /zonalshifts",
      "POST /zonalshifts",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("start_zonal_shift handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(shift, 201));
    const tools = createMcpTools(new ZonalShiftClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "start_zonal_shift");
    if (!tool) {
      throw new Error("start_zonal_shift tool missing");
    }
    const result = await tool.handler({
      awayFrom: "us-east-1a",
      comment: "Bad deployment",
      expiresIn: "2h",
      resourceIdentifier,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(shift);
    expect(calls).toHaveLength(1);
  });

  test("list_zonal_shifts handler forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [shift] }));
    const tools = createMcpTools(new ZonalShiftClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_zonal_shifts");
    if (!tool) {
      throw new Error("list_zonal_shifts tool missing");
    }
    const result = await tool.handler({ status: "EXPIRED", maxResults: 5 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("status")).toBe("EXPIRED");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 485));
    const server = createMcpServer(new ZonalShiftClient({ fetch }));
    const invalid = await server.callTool("cancel_zonal_shift", { zonalShiftId: "abc" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("get_managed_resource", {
      resourceIdentifier,
      extra: true,
    });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("cancel_zonal_shift", { zonalShiftId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("485:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new ZonalShiftClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi");
  });
});
