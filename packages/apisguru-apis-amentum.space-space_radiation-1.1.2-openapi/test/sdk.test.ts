import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TrappedFluxMeanParams,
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

const meanParams: TrappedFluxMeanParams = {
  model: "AE9",
  coord_sys: "GEI",
  coord_units: "KM",
  coord1: 3216.6,
  coord2: 35426,
  coord3: 603.4,
  year: 2017,
  month: 1,
  day: 1,
  hour: 0,
  minute: 0,
  second: 0,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /gcr/flux_dlr",
      "GET /trapped/flux_mean",
      "GET /trapped/flux_percentile",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGcrFluxDlr forwards query params and the API-Key header", async () => {
    const payload = { flux: { units: "/m^2/s/sr/(MeV/n)", value: 0.0067 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getGcrFluxDlr({ year: 2017, month: 1, day: 1, z: 6, energy: 100 });
    expect(result.flux?.value).toBe(0.0067);
    expect(result.flux?.units).toBe("/m^2/s/sr/(MeV/n)");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://spacerad.amentum.io");
    expect(url.pathname).toBe("/gcr/flux_dlr");
    expect(url.searchParams.get("year")).toBe("2017");
    expect(url.searchParams.get("month")).toBe("1");
    expect(url.searchParams.get("day")).toBe("1");
    expect(url.searchParams.get("z")).toBe("6");
    expect(url.searchParams.get("energy")).toBe("100");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTrappedFluxMean sends every positional and time parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ energies: { data: [1], units: "MeV" }, flux: { data: [2], units: "/cm^2/s/MeV" } })
    );
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getTrappedFluxMean(meanParams);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/trapped/flux_mean");
    expect(url.searchParams.get("model")).toBe("AE9");
    expect(url.searchParams.get("coord_sys")).toBe("GEI");
    expect(url.searchParams.get("coord_units")).toBe("KM");
    expect(url.searchParams.get("coord1")).toBe("3216.6");
    expect(url.searchParams.get("coord2")).toBe("35426");
    expect(url.searchParams.get("coord3")).toBe("603.4");
    expect(url.searchParams.get("year")).toBe("2017");
    expect(url.searchParams.get("hour")).toBe("0");
    expect(url.searchParams.get("minute")).toBe("0");
    expect(url.searchParams.get("second")).toBe("0");
    expect(url.searchParams.has("percentile")).toBe(false);
  });

  test("getTrappedFluxPercentile adds the percentile parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ energies: { data: [], units: "MeV" }, flux: { data: [], units: "/cm^2/s/MeV" } })
    );
    const client = new OrchidClient({ fetch });
    await client.getTrappedFluxPercentile({ ...meanParams, percentile: 50 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/trapped/flux_percentile");
    expect(url.searchParams.get("percentile")).toBe("50");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ flux: { value: 1 } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getGcrFluxDlr({ year: 2017, month: 1, day: 1, z: 6, energy: 100 });
    expect(result.flux?.value).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTrappedFluxMean(meanParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGcrFluxDlr({ year: 2017, month: 1, day: 1, z: 6, energy: 100 })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTrappedFluxPercentile({ ...meanParams, percentile: 50 })).rejects.toThrow(
      "Malformed JSON response"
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
    await expect(client.getTrappedFluxMean(meanParams, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/gcr/flux_dlr")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.getTrappedFluxMean(meanParams)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /gcr/flux_dlr", "GET /trapped/flux_mean", "GET /trapped/flux_percentile"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("calculate_gcr_flux_dlr handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ flux: { units: "/m^2/s/sr/(MeV/n)", value: 0.5 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "calculate_gcr_flux_dlr");
    if (!tool) {
      throw new Error("calculate_gcr_flux_dlr tool missing");
    }
    const result = await tool.handler({ year: 2017, month: 1, day: 1, z: 6, energy: 100 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"flux\":{\"units\":\"/m^2/s/sr/(MeV/n)\",\"value\":0.5}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("energy")).toBe("100");
  });

  test("trapped handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("calculate_trapped_flux_mean", { ...meanParams, model: "NOPE" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("calculate_trapped_flux_percentile", { ...meanParams, percentile: 50 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("trapped handler succeeds with a mocked response", async () => {
    const payload = {
      energies: { data: [0.04, 0.07], units: "MeV" },
      flux: { data: [10, 20], units: "/cm^2/s/MeV" },
    };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("calculate_trapped_flux_mean", meanParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
