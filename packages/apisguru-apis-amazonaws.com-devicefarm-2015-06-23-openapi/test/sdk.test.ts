import { describe, expect, test } from "bun:test";
import {
  DeviceFarmApiError,
  DeviceFarmClient,
  SDK_ENDPOINTS,
  operationPath,
  resolveSameOrigin,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, missingOperations } from "../src/mcp";

interface RecordedRequest {
  url: string;
  method: string;
  target: string | null;
  contentType: string | null;
  body: unknown;
}

function mockFetch(
  handler: (req: RecordedRequest, call: number) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fetchImpl = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const request = new Request(input, init);
      const text = await request.text();
      const recorded: RecordedRequest = {
        url: request.url,
        method: request.method,
        target: request.headers.get("X-Amz-Target"),
        contentType: request.headers.get("Content-Type"),
        body: text.length > 0 ? (JSON.parse(text) as unknown) : undefined,
      };
      calls.push(recorded);
      return handler(recorded, calls.length);
    },
    { preconnect: (): void => undefined }
  );
  return { fetch: fetchImpl, calls };
}

const BASE = "https://devicefarm.us-east-1.amazonaws.com";

describe("DeviceFarmClient", () => {
  test("posts JSON to the operation path with the X-Amz-Target header", async () => {
    const mock = mockFetch(
      () =>
        new Response(JSON.stringify({ project: { arn: "arn:aws:devicefarm:us-east-1:1:project:p" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new DeviceFarmClient({ baseUrl: BASE, fetch: mock.fetch });
    const result = await client.createProject<{ project: { arn: string } }>({ name: "demo" });

    expect(result.project.arn).toBe("arn:aws:devicefarm:us-east-1:1:project:p");
    expect(mock.calls).toHaveLength(1);
    const sent = mock.calls[0]!;
    expect(sent.method).toBe("POST");
    expect(sent.url).toBe(`${BASE}/#X-Amz-Target=DeviceFarm_20150623.CreateProject`);
    expect(sent.target).toBe("DeviceFarm_20150623.CreateProject");
    expect(sent.contentType).toBe("application/x-amz-json-1.1");
    expect(sent.body).toEqual({ name: "demo" });
  });

  test("forwards nextToken as a query parameter", async () => {
    const mock = mockFetch(() => new Response(JSON.stringify({ projects: [] }), { status: 200 }));
    const client = new DeviceFarmClient({ baseUrl: BASE, fetch: mock.fetch });
    await client.listProjects({ nextToken: "abc123" });

    const url = new URL(mock.calls[0]!.url);
    expect(url.searchParams.get("nextToken")).toBe("abc123");
    expect(url.hash).toBe("#X-Amz-Target=DeviceFarm_20150623.ListProjects");
  });

  test("retries on 503 and then succeeds", async () => {
    const mock = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 503, headers: { "Retry-After": "0" } })
        : new Response(JSON.stringify({ device: { name: "Pixel" } }), { status: 200 })
    );
    const client = new DeviceFarmClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getDevice<{ device: { name: string } }>({
      arn: "arn:aws:devicefarm:us-east-1:1:device:d",
    });

    expect(result.device.name).toBe("Pixel");
    expect(mock.calls).toHaveLength(2);
  });

  test("throws DeviceFarmApiError without retrying on a 400", async () => {
    const mock = mockFetch(
      () => new Response(JSON.stringify({ message: "bad arn" }), { status: 400 })
    );
    const client = new DeviceFarmClient({ baseUrl: BASE, fetch: mock.fetch, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.getRun({ arn: "arn:aws:devicefarm:us-east-1:1:run:r" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DeviceFarmApiError);
    const apiError = caught as DeviceFarmApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.operationId).toBe("GetRun");
    expect(apiError.body).toEqual({ message: "bad arn" });
    expect(mock.calls).toHaveLength(1);
  });

  test("buildUrl resolves the operation path against the base URL", () => {
    const client = new DeviceFarmClient({
      baseUrl: BASE,
      fetch: mockFetch(() => new Response("{}")).fetch,
    });
    expect(client.buildUrl(operationPath("GetUpload"))).toBe(
      `${BASE}/#X-Amz-Target=DeviceFarm_20150623.GetUpload`
    );
  });

  test("rejects CRLF injection in a custom header", async () => {
    const mock = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new DeviceFarmClient({ baseUrl: BASE, fetch: mock.fetch });
    await expect(
      client.getUpload(
        { arn: "arn:aws:devicefarm:us-east-1:1:upload:u" },
        { headers: { "X-Evil": "value\r\nInjected: 1" } }
      )
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("resolveSameOrigin", () => {
  test("blocks protocol-relative cross-origin paths", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=DeviceFarm_20150623.GetRun").origin).toBe(
      "https://devicefarm.us-east-1.amazonaws.com"
    );
  });
});

describe("MCP tools", () => {
  test("covers every SDK endpoint", () => {
    expect(SDK_ENDPOINTS).toHaveLength(77);
    expect(MCP_TOOLS).toHaveLength(77);
    expect(missingOperations()).toEqual([]);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
  });

  test("handler forwards validated input to the SDK", async () => {
    const mock = mockFetch(
      () => new Response(JSON.stringify({ upload: { status: "SUCCEEDED" } }), { status: 200 })
    );
    const client = new DeviceFarmClient({ baseUrl: BASE, fetch: mock.fetch });
    const result = await callTool(
      "GetUpload",
      { arn: "arn:aws:devicefarm:us-east-1:1:upload:u" },
      client
    );

    expect(result).toEqual({ upload: { status: "SUCCEEDED" } });
    expect(mock.calls[0]!.target).toBe("DeviceFarm_20150623.GetUpload");
    expect(mock.calls[0]!.body).toEqual({ arn: "arn:aws:devicefarm:us-east-1:1:upload:u" });
  });

  test("input schema rejects a payload missing a required field", () => {
    const tool = findTool("ScheduleRun");
    expect(tool).toBeDefined();
    const parsed = tool!.inputSchema.safeParse({
      projectArn: "arn:aws:devicefarm:us-east-1:1:project:p",
    });
    expect(parsed.success).toBe(false);
  });

  test("unknown tool names are rejected", async () => {
    await expect(callTool("NoSuchOperation", {})).rejects.toThrow("Unknown MCP tool");
  });
});
