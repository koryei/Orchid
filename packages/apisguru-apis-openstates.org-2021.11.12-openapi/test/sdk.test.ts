import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenStatesClient,
  SDK_ENDPOINTS,
  createClient,
  type Bill,
  type BillList,
  type FetchLike,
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

const pagination = { per_page: 10, page: 1, max_page: 3, total_items: 24 };

const sampleBill: Bill = {
  id: "ocd-bill/f0049138-1ad8-4506-a2a4-f4dd1251bbba",
  session: "2019",
  jurisdiction: {
    id: "ocd-jurisdiction/country:us/state:nc/government",
    name: "North Carolina",
    classification: "state",
  },
  from_organization: {
    id: "ocd-organization/32aab083-d7a0-44e0-9b95-a7790c542605",
    name: "North Carolina General Assembly",
    classification: "legislature",
  },
  identifier: "HB 1105",
  title: "Adopting a State Scorpion",
  created_at: "2020-01-01T00:00:00Z",
  updated_at: "2020-02-01T00:00:00Z",
  openstates_url: "https://openstates.org/nc/bills/2019/HB1105/",
};

const billList: BillList = { results: [sampleBill], pagination };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /bills",
      "GET /bills/ocd-bill/{openstates_bill_id}",
      "GET /bills/{jurisdiction}/{session}/{bill_id}",
      "GET /committees",
      "GET /committees/{committee_id}",
      "GET /events",
      "GET /events/{event_id}",
      "GET /jurisdictions",
      "GET /jurisdictions/{jurisdiction_id}",
      "GET /metrics",
      "GET /people",
      "GET /people.geo",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
  });
});

describe("OpenStatesClient", () => {
  test("searchBills serialises scalar and repeated array query params", async () => {
    const { fetch, calls } = mockFetch(() => json(billList));
    const client = new OpenStatesClient({ fetch });
    const result = await client.searchBills({
      jurisdiction: "North Carolina",
      subject: ["SCORPIONS", "SYMBOLS"],
      include: ["sponsorships", "votes"],
      sort: "updated_desc",
      per_page: 25,
    });
    expect(result.results[0]?.identifier).toBe("HB 1105");
    expect(result.pagination.total_items).toBe(24);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://v3.openstates.org");
    expect(url.pathname).toBe("/bills");
    expect(url.searchParams.get("jurisdiction")).toBe("North Carolina");
    expect(url.searchParams.getAll("subject")).toEqual(["SCORPIONS", "SYMBOLS"]);
    expect(url.searchParams.getAll("include")).toEqual(["sponsorships", "votes"]);
    expect(url.searchParams.get("sort")).toBe("updated_desc");
    expect(url.searchParams.get("per_page")).toBe("25");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBillById keeps the ocd-bill prefix in the path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBill));
    const client = new OpenStatesClient({ fetch });
    const bill = await client.getBillById("ocd-bill/f0049138-1ad8-4506-a2a4-f4dd1251bbba", {
      include: ["actions"],
    });
    expect(bill.id).toBe(sampleBill.id);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bills/ocd-bill/f0049138-1ad8-4506-a2a4-f4dd1251bbba");
    expect(url.searchParams.getAll("include")).toEqual(["actions"]);
  });

  test("getBill encodes jurisdiction, session and bill id segments", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBill));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getBill("North Carolina", "2019", "HB 1105");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/bills/North%20Carolina/2019/HB%201105");
  });

  test("committee, event and jurisdiction endpoints hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/committees") {
        return json({
          results: [
            {
              id: "ocd-organization/1",
              name: "Health",
              classification: "committee",
              parent_id: "",
              extras: {},
            },
          ],
          pagination,
        });
      }
      if (url.pathname.startsWith("/committees/")) {
        return json({
          id: "ocd-organization/1",
          name: "Health",
          classification: "committee",
          parent_id: "",
          extras: {},
        });
      }
      if (url.pathname === "/events") {
        return json({ results: [], pagination });
      }
      if (url.pathname.startsWith("/events/")) {
        return json({
          id: "ocd-event/1",
          name: "Hearing",
          jurisdiction: sampleBill.jurisdiction,
          description: "",
          classification: "hearing",
          start_date: "2020-01-01",
          end_date: "2020-01-01",
          all_day: false,
          status: "confirmed",
          upstream_id: "1",
          deleted: false,
        });
      }
      if (url.pathname === "/jurisdictions") {
        return json({ results: [], pagination });
      }
      return json({
        id: "ocd-jurisdiction/country:us/state:nc/government",
        name: "North Carolina",
        classification: "state",
        url: "https://nc.gov",
        latest_bill_update: "2020-01-01T00:00:00Z",
        latest_people_update: "2020-01-01T00:00:00Z",
      });
    });
    const client = new OpenStatesClient({ fetch });

    const committees = await client.listCommittees({ chamber: "upper", include: ["memberships"] });
    expect(committees.pagination.page).toBe(1);
    const committee = await client.getCommittee("ocd-organization/1");
    expect(committee.name).toBe("Health");
    const events = await client.listEvents({ deleted: false, require_bills: true });
    expect(events.results).toHaveLength(0);
    const event = await client.getEvent("ocd-event/1", { include: ["agenda"] });
    expect(event.id).toBe("ocd-event/1");
    const jurisdictions = await client.listJurisdictions({ classification: "state" });
    expect(jurisdictions.results).toHaveLength(0);
    const jurisdiction = await client.getJurisdiction(
      "ocd-jurisdiction/country:us/state:nc/government"
    );
    expect(jurisdiction.name).toBe("North Carolina");

    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/committees",
      "/committees/ocd-organization/1",
      "/events",
      "/events/ocd-event/1",
      "/jurisdictions",
      "/jurisdictions/ocd-jurisdiction/country:us/state:nc/government",
    ]);
    const committeesQuery = new URL(calls[0]?.url ?? "");
    expect(committeesQuery.searchParams.get("chamber")).toBe("upper");
    expect(committeesQuery.searchParams.getAll("include")).toEqual(["memberships"]);
    const eventsQuery = new URL(calls[2]?.url ?? "");
    expect(eventsQuery.searchParams.get("deleted")).toBe("false");
    expect(eventsQuery.searchParams.get("require_bills")).toBe("true");
  });

  test("people search and geo lookup build their query strings", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ results: [{ id: "ocd-person/1", name: "Angela Augusta" }], pagination })
    );
    const client = new OpenStatesClient({ fetch, apiKey: "secret-key" });
    const people = await client.searchPeople({
      jurisdiction: "nc",
      id: ["ocd-person/1"],
      org_classification: "upper",
    });
    expect(people.results[0]?.name).toBe("Angela Augusta");
    await client.getPeopleByGeo({ lat: 35.7796, lng: -78.6382, include: ["offices"] });

    const searchUrl = new URL(calls[0]?.url ?? "");
    expect(searchUrl.pathname).toBe("/people");
    expect(searchUrl.searchParams.getAll("id")).toEqual(["ocd-person/1"]);
    expect(searchUrl.searchParams.get("org_classification")).toBe("upper");
    const geoUrl = new URL(calls[1]?.url ?? "");
    expect(geoUrl.pathname).toBe("/people.geo");
    expect(geoUrl.searchParams.get("lat")).toBe("35.7796");
    expect(geoUrl.searchParams.get("lng")).toBe("-78.6382");
    expect(calls[1]?.headers.get("x-api-key")).toBe("secret-key");
  });

  test("metrics returns the raw text payload", async () => {
    const { fetch } = mockFetch(
      () => new Response("# HELP http_requests_total\nhttp_requests_total 12\n", { status: 200 })
    );
    const client = new OpenStatesClient({ fetch });
    const metrics = await client.getMetrics();
    expect(metrics).toContain("http_requests_total 12");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OpenStatesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getEvent("ocd-event/../../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEvent("ocd-event/%2e%2e/secret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getCommittee("ocd-organization/1\\2")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/events/{event_id}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/events/{event_id}", { event_id: "" })).toThrow(
      "Empty path parameter"
    );
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new OpenStatesClient({ baseUrl: "ftp://example.test" }).buildUrl("/bills")).toThrow(
      "Unsupported protocol"
    );
    const client = new OpenStatesClient({ baseUrl: "https://example.test/v3" });
    expect(client.buildUrl("/bills", {}, { page: 2 }).toString()).toBe(
      "https://example.test/v3/bills?page=2"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json(billList)
    );
    const client = new OpenStatesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchBills({ jurisdiction: "nc" })).resolves.toEqual(billList);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OpenStatesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "missing" }, 404));
    const client = new OpenStatesClient({ fetch, maxRetries: 3 });
    await expect(client.getBill("nc", "2019", "HB1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OpenStatesClient({ fetch, maxRetries: 0 });
    await expect(client.listCommittees()).rejects.toThrow("Malformed JSON response");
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
    const client = new OpenStatesClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listJurisdictions({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OpenStatesClient({
      fetch: mockFetch(() => json(billList)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.searchBills()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("bills_search handler executes the SDK call with validated input", async () => {
    const { fetch, calls } = mockFetch(() => json(billList));
    const tools = createMcpTools(new OpenStatesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bills_search");
    if (!tool) {
      throw new Error("bills_search tool missing");
    }
    const result = await tool.handler({ jurisdiction: "North Carolina", page: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(billList));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
    const invalid = await tool.handler({ page: 0 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("people_geo requires numeric coordinates", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [], pagination }));
    const server = createMcpServer(new OpenStatesClient({ fetch }));
    const missing = await server.callTool("people_geo", { include: ["offices"] });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const outOfRange = await server.callTool("people_geo", { lat: 120, lng: 0 });
    expect(outOfRange.isError).toBe(true);
    const ok = await server.callTool("people_geo", { lat: 35.78, lng: -78.64 });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("bill_detail_by_id rejects ids without the ocd-bill prefix and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const server = createMcpServer(new OpenStatesClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("bill_detail_by_id", { openstates_bill_id: "12345" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("bill_detail_by_id", {
      openstates_bill_id: "ocd-bill/f0049138-1ad8-4506-a2a4-f4dd1251bbba",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("metrics tool takes no arguments and returns the text payload", async () => {
    const { fetch } = mockFetch(() => new Response("metric_value 1\n", { status: 200 }));
    const server = createMcpServer(new OpenStatesClient({ fetch }));
    const rejected = await server.callTool("metrics", { unexpected: true });
    expect(rejected.isError).toBe(true);
    const result = await server.callTool("metrics", {});
    expect(result.content[0]?.text).toBe("metric_value 1\n");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OpenStatesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-openstates.org-2021.11.12-openapi");
    expect(server.version).toBe("2021.11.12");
  });
});
