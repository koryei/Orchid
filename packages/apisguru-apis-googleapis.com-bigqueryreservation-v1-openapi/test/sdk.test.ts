import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const RESERVATION = "projects/myproject/locations/US/reservations/team1-prod";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the BigQuery Reservation API", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:move",
      "POST /v1/{name}:split",
      "GET /v1/{parent}/assignments",
      "POST /v1/{parent}/assignments",
      "GET /v1/{parent}/capacityCommitments",
      "POST /v1/{parent}/capacityCommitments",
      "POST /v1/{parent}/capacityCommitments:merge",
      "GET /v1/{parent}/reservations",
      "POST /v1/{parent}/reservations",
      "GET /v1/{parent}:searchAllAssignments",
      "GET /v1/{parent}:searchAssignments",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("bigqueryreservation."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getReservation encodes the resource name and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RESERVATION, slotCapacity: "100" }));
    const client = new OrchidClient({ fetch, accessToken: "tok-123" });
    const reservation = await client.getReservation({ name: RESERVATION, prettyPrint: true });
    expect(reservation.slotCapacity).toBe("100");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://bigqueryreservation.googleapis.com");
    expect(url.pathname).toBe(
      "/v1/projects/myproject/locations/US/reservations/team1-prod"
    );
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createReservation posts a JSON body and query parameters", async () => {
    const payload = { name: RESERVATION, slotCapacity: "200" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const created = await client.createReservation({
      parent: "projects/myproject/locations/US",
      reservationId: "team1-prod",
      body: { slotCapacity: "200" },
      xgafv: "2",
    });
    expect(created).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/myproject/locations/US/reservations");
    expect(url.searchParams.get("reservationId")).toBe("team1-prod");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ slotCapacity: "200" });
  });

  test("listAssignments forwards paging parameters and decodes the envelope", async () => {
    const payload = {
      assignments: [{ name: `${RESERVATION}/assignments/123`, state: "ACTIVE" }],
      nextPageToken: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAssignments({
      parent: RESERVATION,
      pageSize: 10,
      pageToken: "cursor",
    });
    expect(result.nextPageToken).toBe("next");
    expect(result.assignments?.[0]?.state).toBe("ACTIVE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${RESERVATION}/assignments`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
  });

  test("deleteAssignment uses DELETE with the force flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteAssignment({
      name: `${RESERVATION}/assignments/123`,
      force: true,
    });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("splitCapacityCommitment posts to the colon-verb path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ first: { slotCount: "500" }, second: { slotCount: "500" } })
    );
    const client = new OrchidClient({ fetch });
    const split = await client.splitCapacityCommitment({
      name: "projects/p/locations/US/capacityCommitments/1",
      body: { slotCount: "500" },
    });
    expect(split.first?.slotCount).toBe("500");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/p/locations/US/capacityCommitments/1:split"
    );
  });

  test("searchAllAssignments forwards query and page tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({ assignments: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchAllAssignments({
      parent: "projects/-/locations/US",
      query: "assignee=projects/myproject",
      pageSize: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/-/locations/US:searchAllAssignments");
    expect(url.searchParams.get("query")).toBe("assignee=projects/myproject");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ reservations: [] }));
    const client = new OrchidClient({ fetch });
    await client.listReservations({ parent: "projects/p/locations/US" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: RESERVATION })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReservation({ name: RESERVATION })).resolves.toEqual({ name: RESERVATION });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listReservations({ parent: "projects/p/locations/US" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad name" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getReservation({ name: "projects/p" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReservation({ name: RESERVATION })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.getReservation({ name: RESERVATION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.getReservation({ name: RESERVATION })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("expandPath encodes segments and rejects missing parameters", () => {
    expect(expandPath("/v1/{parent}/reservations", { parent: "projects/a b/locations/US" })).toBe(
      "/v1/projects/a%20b/locations/US/reservations"
    );
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_reservation handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RESERVATION }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_reservation");
    if (!tool) {
      throw new Error("get_reservation tool missing");
    }
    const result = await tool.handler({ name: RESERVATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: RESERVATION });
    expect(calls).toHaveLength(1);
  });

  test("create_capacity_commitment validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ slotCount: "100" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_capacity_commitment", { parent: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_capacity_commitment", {
      parent: "projects/p/locations/US",
      capacityCommitmentId: "commit-1",
      body: { slotCount: "100", plan: "FLEX" },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("capacityCommitmentId")).toBe("commit-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ slotCount: "100", plan: "FLEX" });
  });

  test("move_assignment reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("move_assignment", {
      name: `${RESERVATION}/assignments/1`,
      body: { destinationId: RESERVATION },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools hides handlers", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(Object.keys(listed[0] ?? {})).toEqual(["name", "description", "inputSchema"]);
  });
});
