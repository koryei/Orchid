import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Registrant,
  type Training,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const organizer = { organizerKey: "42", email: "a@example.test", givenName: "Ada", surname: "Lovelace" };

const training: Training = {
  trainingId: "123456789",
  name: "Intro",
  description: "Intro training",
  timeZone: "America/New_York",
  times: [{ startDate: "2030-01-01T10:00:00Z", endDate: "2030-01-01T11:00:00Z" }],
  organizers: [organizer],
  registrationSettings: { disableConfirmationEmail: false, disableWebRegistration: false },
  trainingKey: "777",
};

const registrant: Registrant = {
  email: "r@example.test",
  givenName: "Grace",
  surname: "Hopper",
  status: "APPROVED",
  registrationDate: "2030-01-01T09:00:00Z",
  joinUrl: "https://join.example.test/1",
  confirmationUrl: "https://confirm.example.test/1",
  registrantKey: "9001",
};

describe("SDK endpoint manifest", () => {
  test("covers all 22 GoToTraining operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /accounts/{accountKey}/organizers");
    expect(keys).toContain("PUT /organizers/{organizerKey}/trainings/{trainingKey}/times");
    expect(keys).toContain("GET /trainings/{trainingKey}/recordings/{recordingId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAllTrainings fills path parameters and sends the access token", async () => {
    const { fetch, calls } = mockFetch(() => json([training]));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getAllTrainings(5150);
    expect(result).toEqual([training]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.getgo.com/G2T/rest/organizers/5150/trainings");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("scheduleTraining posts the JSON body and returns the training key", async () => {
    const { fetch, calls } = mockFetch(() => json("training-key-1", 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/G2T/rest/" });
    const created = await client.scheduleTraining(11, {
      name: "Intro",
      timeZone: "UTC",
      times: [{ startDate: "2030-01-01T10:00:00Z", endDate: "2030-01-01T11:00:00Z" }],
    });
    expect(created).toBe("training-key-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://example.test/G2T/rest/organizers/11/trainings");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "Intro",
      timeZone: "UTC",
      times: [{ startDate: "2030-01-01T10:00:00Z", endDate: "2030-01-01T11:00:00Z" }],
    });
  });

  test("cancelTraining resolves on 204 and cancelRegistration encodes keys", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new OrchidClient({ fetch });
    await expect(client.cancelTraining(1, 2)).resolves.toBeUndefined();
    await expect(client.cancelRegistration(1, 2, 3)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(calls[1]?.url).toBe("https://api.getgo.com/G2T/rest/organizers/1/trainings/2/registrants/3");
  });

  test("getRecordingDownloadById follows the 302 Location header", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 302, headers: { Location: "https://files.example.test/r.mp4" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getRecordingDownloadById(5, 6)).resolves.toBe("https://files.example.test/r.mp4");
  });

  test("getRegistrant decodes a single registrant from the nested path", async () => {
    const { fetch, calls } = mockFetch(() => json(registrant));
    const client = new OrchidClient({ fetch });
    const single = await client.getRegistrant(7, 8, 9);
    expect(single).toEqual(registrant);
    expect(calls[0]?.url).toBe("https://api.getgo.com/G2T/rest/organizers/7/trainings/8/registrants/9");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([training])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAllTrainings(1)).resolves.toEqual([training]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.startTraining(3).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and reports the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTraining(1, 2)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getStartUrl(1, 2)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAttendanceDetails(1, 2, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ headers: { "X-Trace": "a\r\nb" } });
    await expect(client.getAllTrainings(1)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("buildUrl sets query parameters and skips empty values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/trainings/1/recordings", { page: 2, filter: undefined, blank: "" });
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("filter")).toBe(false);
    expect(url.searchParams.has("blank")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_training handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(training));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_training");
    if (!tool) {
      throw new Error("get_training tool missing");
    }
    const result = await tool.handler({ organizerKey: 1, trainingKey: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(training);
  });

  test("get_registrants handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_registrants", { organizerKey: -1, trainingKey: 2 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_registrants", { organizerKey: 1, trainingKey: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("schedule_training handler posts a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json("key-9", 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("schedule_training", {
      organizerKey: 4,
      body: {
        name: "Session",
        timeZone: "UTC",
        times: [{ startDate: "2030-01-01T10:00:00Z", endDate: "2030-01-01T11:00:00Z" }],
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("key-9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.getgo.com/G2T/rest/organizers/4/trainings");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
    expect(server.name).toBe("apisguru-apis-getgo.com-gototraining-1.0.0-swagger");
  });
});
