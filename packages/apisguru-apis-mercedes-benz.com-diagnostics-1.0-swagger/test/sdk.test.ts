import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DtcDataContainer,
  type DtcSnapshotDataContainer,
  type EcuDataContainer,
  type FetchLike,
  type ResourceDataContainer,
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

const dtcPayload: DtcDataContainer = {
  dtcReadout: {
    id: "readout-1",
    messageTimestamp: "2024-01-01T00:00:00Z",
    asyncStatus: "Complete",
    vehicleId: "WDD111111PKW01000",
    dtcs: [{ dtcId: "C163AFA", ecuId: "DTR212", status: "ACTIVE", occurrenceCounter: 3 }],
  },
};

const snapshotPayload: DtcSnapshotDataContainer = {
  dtcSnapshotReadout: {
    id: "snapshot-1",
    messageTimestamp: "2024-01-01T00:00:00Z",
    asyncStatus: "Complete",
    vehicleId: "WDD111111PKW01000",
    ecuId: "DTR212",
    dtcId: "C163AFA",
    dtcSnapshotParameters: [{ id: "EngineSpeed", value: "812" }],
  },
};

const ecuPayload: EcuDataContainer = {
  ecuReadout: {
    id: "ecu-1",
    messageTimestamp: "2024-01-01T00:00:00Z",
    asyncStatus: "Complete",
    vehicleId: "WDD111111PKW01000",
    ecus: [{ ecuId: "DTR212", hardwareIds: ["HW-1"], softwareIds: ["SW-1"] }],
  },
};

const resourcePayload: ResourceDataContainer = {
  resourceReadout: {
    id: "res-1",
    messageTimestamp: "2024-01-01T00:00:00Z",
    asyncStatus: "Complete",
    vehicleId: "WDD111111PKW01000",
    resources: [{ api: "https://api.mercedes-benz.com/dtc", name: "dtc", version: "1" }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /vehicles/{vehicleId}/dtcReadouts",
      "POST /vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts",
      "POST /vehicles/{vehicleId}/ecuReadouts",
      "POST /vehicles/{vehicleId}/resourceReadouts",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDtcReadouts posts to the documented path with query filters", async () => {
    const { fetch, calls } = mockFetch(() => json(dtcPayload, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.getDtcReadouts({
      vehicleId: "WDD111111PKW01000",
      ecuId: "DTR212",
      dtcStatus: "ACTIVE",
    });
    expect(result).toEqual(dtcPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mercedes-benz.com");
    expect(url.pathname).toBe("/remotediagnostic_tryout/v1/vehicles/WDD111111PKW01000/dtcReadouts");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("ecuId")).toBe("DTR212");
    expect(url.searchParams.get("dtcStatus")).toBe("ACTIVE");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDtcSnapshotReadouts interpolates every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(snapshotPayload, 201));
    const client = createClient({ fetch });
    const result = await client.getDtcSnapshotReadouts({
      vehicleId: "WDD111111PKW01000",
      ecuId: "DTR212",
      dtcId: "C163AFA",
    });
    expect(result.dtcSnapshotReadout?.dtcSnapshotParameters?.[0]).toEqual({
      id: "EngineSpeed",
      value: "812",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/remotediagnostic_tryout/v1/vehicles/WDD111111PKW01000/ecuId/DTR212/dtcId/C163AFA/dtcSnapshotReadouts"
    );
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getEcuReadouts honours a custom baseUrl and optional ecuId", async () => {
    const { fetch, calls } = mockFetch(() => json(ecuPayload, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getEcuReadouts({ vehicleId: "WDD111111PKW01000", ecuId: "DTR212" });
    expect(result.ecuReadout?.ecus?.[0]?.softwareIds).toEqual(["SW-1"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/vehicles/WDD111111PKW01000/ecuReadouts");
    expect(url.searchParams.get("ecuId")).toBe("DTR212");
  });

  test("getResourceReadouts omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(resourcePayload, 201));
    const client = new OrchidClient({ fetch });
    await client.getResourceReadouts({ vehicleId: "WDD111111PKW01000" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
    expect(url.pathname.endsWith("/resourceReadouts")).toBe(true);
  });

  test("rejects path traversal inside path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ecuPayload, 201));
    const client = new OrchidClient({ fetch });
    await expect(client.getEcuReadouts({ vehicleId: "../../admin" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "429" }, 429, { "Retry-After": "0" }) : json(ecuPayload, 201)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEcuReadouts({ vehicleId: "WDD1" })).resolves.toEqual(ecuPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "503", errorMessage: "down" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getResourceReadouts({ vehicleId: "WDD1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "503", errorMessage: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errorCode: "400", errorMessage: "bad request" }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDtcReadouts({ vehicleId: "WDD1" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEcuReadouts({ vehicleId: "WDD1" })).rejects.toThrow(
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
    await expect(
      client.getEcuReadouts({ vehicleId: "WDD1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/vehicles/WDD1/ecuReadouts")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ecuPayload, 201));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getEcuReadouts({ vehicleId: "WDD1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /vehicles/{vehicleId}/dtcReadouts",
      "POST /vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts",
      "POST /vehicles/{vehicleId}/ecuReadouts",
      "POST /vehicles/{vehicleId}/resourceReadouts",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_dtc_readouts handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(dtcPayload, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_dtc_readouts");
    if (!tool) {
      throw new Error("get_dtc_readouts tool missing");
    }
    const result = await tool.handler({ vehicleId: "WDD111111PKW01000", ecuId: "DTR212" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(dtcPayload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ecuId")).toBe("DTR212");
  });

  test("get_dtc_snapshot_readouts validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(snapshotPayload, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_dtc_snapshot_readouts", { vehicleId: "WDD1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_dtc_snapshot_readouts", {
      vehicleId: "WDD111111PKW01000",
      ecuId: "DTR212",
      dtcId: "C163AFA",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/ecuId/DTR212/dtcId/C163AFA/");
  });

  test("get_ecu_readouts handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "500", errorMessage: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_ecu_readouts", { vehicleId: "WDD1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("get_resource_readouts handler is wired and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(resourcePayload, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("get_resource_readouts", { vehicleId: "WDD111111PKW01000" });
    expect(ok.isError).toBeUndefined();
    expect(server.listTools()).toHaveLength(4);
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
  });
});
