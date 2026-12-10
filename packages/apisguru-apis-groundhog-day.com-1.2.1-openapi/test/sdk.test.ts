import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Groundhog,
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

const phil: Groundhog = {
  id: 1,
  slug: "punxsutawney-phil",
  shortname: "Phil",
  name: "Punxsutawney Phil",
  city: "Punxsutawney",
  region: "Pennsylvania",
  country: "USA",
  coordinates: "40.9311988,-78.9622483",
  source: "https://www.groundhog.org/history-past-predictions",
  contact: "",
  currentPrediction: "https://www.groundhog.org/prognostication",
  isGroundhog: 1,
  type: "Groundhog",
  active: 1,
  description: "Punxsutawney Phil is a superstar prognosticating groundhog.",
  image: "https://groundhog-day.com/images/ghogs/punxsutawney-phil.png",
  predictions: [{ year: 2022, shadow: 1, details: "Shadow at 7:27 AM." }],
  predictionsCount: 127,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1",
      "GET /api/v1/groundhogs",
      "GET /api/v1/groundhogs/{slug}",
      "GET /api/v1/predictions",
      "GET /api/v1/spec",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRoot decodes the welcome payload", async () => {
    const payload = {
      message: "Hello! Welcome to the Groundhog Day API",
      _links: {
        self: { href: "https://groundhog-day.com/api/v1/" },
        spec: { href: "https://groundhog-day.com/api/v1/spec" },
        groundhog: { href: "https://groundhog-day.com/api/v1/groundhogs/wiarton-willie" },
        groundhogs: { href: "https://groundhog-day.com/api/v1/groundhogs" },
        predictions: { href: "https://groundhog-day.com/api/v1/predictions?year=2022" },
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getRoot();
    expect(result.message).toBe("Hello! Welcome to the Groundhog Day API");
    expect(result._links?.spec.href).toBe("https://groundhog-day.com/api/v1/spec");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://groundhog-day.com/api/v1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listGroundhogs forwards country and isGroundhog filters", async () => {
    const payload = { groundhogs: [phil] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listGroundhogs({ country: "Canada", isGroundhog: "0" });
    expect(result.groundhogs?.[0]?.slug).toBe("punxsutawney-phil");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/groundhogs");
    expect(url.searchParams.get("country")).toBe("Canada");
    expect(url.searchParams.get("isGroundhog")).toBe("0");
  });

  test("getGroundhog interpolates and encodes the slug path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ groundhog: phil }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getGroundhog("lucy-the-lobster");
    expect(result.groundhog?.id).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/api/v1/groundhogs/lucy-the-lobster");
  });

  test("getGroundhog rejects slugs with traversal characters", async () => {
    const { fetch, calls } = mockFetch(() => json({ groundhog: phil }));
    const client = new OrchidClient({ fetch });
    await expect(client.getGroundhog("../../etc/passwd")).rejects.toThrow("Invalid groundhog slug");
    expect(calls).toHaveLength(0);
  });

  test("listPredictions sends the year query parameter and omits empties", async () => {
    const { fetch, calls } = mockFetch(() => json({ predictions: [{ year: 2020, shadow: 0, details: "" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listPredictions({ year: 2020 });
    expect(result.predictions?.[0]?.year).toBe(2020);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/predictions");
    expect(url.searchParams.get("year")).toBe("2020");

    await client.listPredictions();
    const second = new URL(calls[1]?.url ?? "");
    expect([...second.searchParams.keys()]).toEqual([]);
  });

  test("getSpec returns the raw YAML document text", async () => {
    const yaml = "openapi: 3.0.0\ninfo:\n  title: Groundhog Day API\n";
    const { fetch, calls } = mockFetch(
      () => new Response(yaml, { status: 200, headers: { "Content-Type": "text/yaml; charset=UTF-8" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getSpec();
    expect(result).toBe(yaml);
    expect(calls[0]?.headers.get("Accept")).toBe("text/yaml");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ groundhogs: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroundhogs()).resolves.toEqual({ groundhogs: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRoot().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 bad request responses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { status: 400, message: "Bad groundhog identifier", timestamp: "2022-10-03" } }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGroundhog("fake")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRoot()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRoot({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ message: "hi" }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getRoot()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/v1",
      "GET /api/v1/groundhogs",
      "GET /api/v1/groundhogs/{slug}",
      "GET /api/v1/predictions",
      "GET /api/v1/spec",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_groundhogs handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ groundhogs: [phil] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_groundhogs");
    if (!tool) {
      throw new Error("list_groundhogs tool missing");
    }
    const result = await tool.handler({ country: "USA" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").groundhogs[0].slug).toBe("punxsutawney-phil");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("country")).toBe("USA");
  });

  test("get_groundhog handler validates input and forwards the slug", async () => {
    const { fetch, calls } = mockFetch(() => json({ groundhog: phil }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_groundhog", { slug: "Not A Slug" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_groundhog", { slug: "punxsutawney-phil" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/groundhogs/punxsutawney-phil");
  });

  test("list_predictions handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { status: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_predictions", { year: 2022 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("api_root and get_api_spec handlers round-trip their payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname === "/api/v1/spec"
        ? new Response("openapi: 3.0.0", { status: 200 })
        : json({ message: "Hello!" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const root = await server.callTool("api_root", {});
    expect(root.content[0]?.text).toBe(JSON.stringify({ message: "Hello!" }));
    const spec = await server.callTool("get_api_spec", {});
    expect(spec.content[0]?.text).toBe("openapi: 3.0.0");
    expect(server.listTools()).toHaveLength(5);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
