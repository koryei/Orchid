import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
}

function mockFetch(handler: (url: URL) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString() });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Placeholder values for every `{name}` of a path template. */
function pathValues(template: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && name !== "shortName") {
      values[name] = "id-1";
    }
  }
  return values;
}

describe("table-driven endpoint dispatch", () => {
  test("every SDK endpoint is reachable through callOperation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    for (const endpoint of SDK_ENDPOINTS) {
      await client.callOperation(endpoint.operationId, pathValues(endpoint.path));
      const url = new URL(calls[calls.length - 1]?.url ?? "");
      expect(url.pathname.startsWith("/v2/tier1/acme/")).toBe(true);
      expect(url.pathname.includes("{")).toBe(false);
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("rejects an operation id that is not in the table", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, shortName: "acme" });
    expect(() => client.callOperation("NoSuchOperation", {})).toThrow("Unknown operation");
  });

  test("rejects a call whose path parameter is missing", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, shortName: "acme" });
    await expect(client.callOperation("AreaController_area", {})).rejects.toThrow("Unresolved path parameter");
  });

  test("drops empty optional query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await client.downloadPhoto("p1", { width: undefined, height: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("width")).toBe(false);
    expect(url.searchParams.get("height")).toBe("0");
  });

  test("forwards every advertised sales filter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await client.getAdvertisedSales({
      branchID: "b1",
      offset: 1,
      count: 2,
      onlyDevelopement: false,
      onlyInvestements: true,
      minimumPrice: 10,
      maximumPrice: 20,
      minimumBeds: 1,
      minimumBathrooms: 1,
      minimumEnsuites: 1,
      minimumToilets: 1,
      minimumReception: 1,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier1/acme/sales/advertisedsales");
    for (const key of [
      "branchID",
      "offset",
      "count",
      "onlyDevelopement",
      "onlyInvestements",
      "minimumPrice",
      "maximumPrice",
      "minimumBeds",
      "minimumBathrooms",
      "minimumEnsuites",
      "minimumToilets",
      "minimumReception",
    ]) {
      expect(url.searchParams.has(key)).toBe(true);
    }
  });

  test("sends advertised tenancy date ranges as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await client.getAdvertisedTenanciesBetweenDates({
      branchID: "b1",
      offset: 0,
      count: 3,
      rangeStartDate: "2024-01-01T00:00:00Z",
      rangeEndDate: "2024-02-01T00:00:00Z",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("rangeStartDate")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("rangeEndDate")).toBe("2024-02-01T00:00:00Z");
  });
});

describe("generated MCP schemas", () => {
  function tool(name: string): (typeof MCP_TOOLS)[number] {
    const found = MCP_TOOLS.find((entry) => entry.name === name);
    if (!found) {
      throw new Error(`${name} tool missing`);
    }
    return found;
  }

  test("path parameters are required while query parameters are optional", () => {
    const area = tool("get_area");
    expect(area.inputSchema.safeParse({}).success).toBe(false);
    expect(area.inputSchema.safeParse({ areaID: "a1" }).success).toBe(true);
    const areas = tool("list_areas");
    expect(areas.inputSchema.safeParse({}).success).toBe(true);
    expect(areas.inputSchema.safeParse({ offset: -1, count: 1 }).success).toBe(false);
    expect(areas.inputSchema.safeParse({ offset: 0, count: 0 }).success).toBe(false);
    expect(areas.inputSchema.safeParse({ offset: 0, count: 1001 }).success).toBe(false);
    expect(areas.inputSchema.safeParse({ offset: 0, count: 1000 }).success).toBe(true);
  });

  test("the configured shortName is not a caller input", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ shortName: "other" }).success).toBe(false);
    }
    expect(tool("get_company").inputSchema.safeParse({}).success).toBe(true);
  });

  test("optional download dimensions are validated when present", () => {
    const photo = tool("download_photo");
    expect(photo.inputSchema.safeParse({ photoID: "p1" }).success).toBe(true);
    expect(photo.inputSchema.safeParse({ photoID: "p1", width: 10, height: 20 }).success).toBe(true);
    expect(photo.inputSchema.safeParse({ photoID: "p1", width: -1 }).success).toBe(false);
  });

  test("boolean and numeric search filters keep their types", () => {
    const sales = tool("search_advertised_sales");
    const base = { branchID: "b1", offset: 0, count: 1, onlyDevelopement: true, onlyInvestements: false };
    expect(sales.inputSchema.safeParse(base).success).toBe(true);
    expect(sales.inputSchema.safeParse({ ...base, minimumBeds: "two" }).success).toBe(false);
  });

  test("tool handlers surface upstream error statuses", async () => {
    const tools = createMcpTools(
      new OrchidClient({ fetch: mockFetch(() => json({ message: "nope" }, 403)).fetch, shortName: "acme" })
    );
    const photo = tools.find((entry) => entry.name === "get_photo");
    if (!photo) {
      throw new Error("get_photo tool missing");
    }
    const result = await photo.handler({ photoID: "p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });
});
