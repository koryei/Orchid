import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BigQueryReservationClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://sandbox.bigqueryreservation.test";
const PARENT = "projects/demo/locations/US/reservations/team1-prod";

describe("SDK endpoint manifest", () => {
  test("declares 13 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("BigQueryReservationClient", () => {
  test("lists reservations with query parameters and parses JSON", async () => {
    const { fetch, calls } = mockFetch([
      {
        body: JSON.stringify({
          reservations: [{ name: "projects/demo/locations/US/reservations/r1", slotCapacity: "100" }],
          nextPageToken: "tok",
        }),
      },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const response = await client.listReservations(PARENT, { pageSize: 2, filter: "reservation.slot_capacity > 10" });
    expect(response.reservations?.length).toBe(1);
    expect(response.nextPageToken).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/reservations`);
    expect(url.searchParams.get("pageSize")).toBe("2");
    expect(url.searchParams.get("filter")).toBe("reservation.slot_capacity > 10");
  });

  test("creates a reservation with a JSON body and returns the created resource", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: `${PARENT}/reservations/r2`, slotCapacity: "50" }) }]);
    const client = new BigQueryReservationClient({ baseUrl: BASE, fetch });
    const created = await client.createReservation(PARENT, { slotCapacity: "50", ignoreIdleSlots: true }, {
      reservationId: "r2",
    });
    expect(created.slotCapacity).toBe("50");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ slotCapacity: "50", ignoreIdleSlots: true });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("reservationId")).toBe("r2");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "x" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getReservation("projects/demo locations/US/reservations/a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/demo%20locations/US/reservations/a%20b");
    expect(() => buildUrl(BASE, "/v1beta1/{name}", { name: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1beta1/{name}", {})).toThrow("Missing path parameter");
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ name: "r1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const reservation = await client.getReservation(`${PARENT}/reservations/r1`);
    expect(reservation.name).toBe("r1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404, message: "not found" } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.getReservation("projects/missing/locations/US/reservations/none");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends bearer auth and API key headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "r1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, token: "ya29.secret", apiKey: "key-123" });
    await client.getReservation(`${PARENT}/reservations/r1`);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer ya29.secret");
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("key-123");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("moves and splits resources with POST bodies", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "assignment/1", state: "ACTIVE" }) },
      { body: JSON.stringify({ first: { slotCount: "100" }, second: { slotCount: "200" } }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const moved = await client.moveAssignment(`${PARENT}/assignments/123`, {
      destinationId: "projects/demo/locations/US/reservations/r2",
    });
    const split = await client.splitCapacityCommitment("projects/demo/locations/US/capacityCommitments/1", {
      slotCount: "100",
    });
    expect(moved.state).toBe("ACTIVE");
    expect(split.second?.slotCount).toBe("200");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(calls[0]?.url.endsWith("/assignments/123:move")).toBe(true);
    expect(calls[1]?.url.endsWith("/capacityCommitments/1:split")).toBe(true);
  });

  test("deletes an assignment with the force flag", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.deleteAssignment(`${PARENT}/assignments/123`, { force: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.searchAssignments(PARENT)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: `${PARENT}/reservations/r1`, slotCapacity: "10" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("bigqueryreservation_reservations_get", { name: `${PARENT}/reservations/r1` }, context);
    expect(result).toEqual({ name: `${PARENT}/reservations/r1`, slotCapacity: "10" });
    expect(calls[0]?.url.endsWith(`/v1beta1/${PARENT}/reservations/r1`)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("bigqueryreservation_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("bigqueryreservation_reservations_get", { name: "" }, context)).rejects.toThrow();
    await expect(
      callTool("bigqueryreservation_reservations_get", { name: "projects/p", extra: 1 }, context)
    ).rejects.toThrow();
  });

  test("creates an assignment through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: `${PARENT}/assignments/1` }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const created = await callTool(
      "bigqueryreservation_assignments_create",
      { parent: PARENT, assignmentId: "a1", assignment: { assignee: "projects/demo", jobType: "QUERY" } },
      context
    );
    expect(created).toEqual({ name: `${PARENT}/assignments/1` });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("assignmentId")).toBe("a1");
    expect(JSON.parse(calls[0]?.body ?? "{}").jobType).toBe("QUERY");
  });
});
