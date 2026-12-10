import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function recorder(responses: readonly Response[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    const response = responses[index] ?? responses[responses.length - 1];
    index += 1;
    if (!response) {
      throw new Error("no mock response configured");
    }
    return response.clone();
  };
  return { fetch: fetchImpl, calls };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("OrchidClient", () => {
  test("invokes GET /Nodes with the default api-version query and parses JSON", async () => {
    const mock = recorder([json({ Items: [{ Name: "_Node_0" }] })]);
    const client = new OrchidClient({ baseUrl: "http://cluster.local:19080", fetch: mock.fetch });

    const result = await client.invoke("GET", "/Nodes");

    expect(result).toEqual({ Items: [{ Name: "_Node_0" }] });
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("http://cluster.local:19080/Nodes?api-version=6.0");
    expect(call?.headers.get("accept")).toBe("application/json");
  });

  test("substitutes path parameters and honours explicit query overrides", async () => {
    const mock = recorder([json({ NodeStatus: "Up" })]);
    const client = new OrchidClient({ baseUrl: "http://cluster.local:19080", fetch: mock.fetch });

    await client.invoke("GET", "/Nodes/{nodeName}", {
      pathParams: { nodeName: "N0060" },
      query: { "api-version": "6.0", timeout: 30 },
    });

    const call = mock.calls[0];
    expect(call?.url).toBe("http://cluster.local:19080/Nodes/N0060?api-version=6.0&timeout=30");
  });

  test("rejects missing path parameters before issuing a request", async () => {
    const mock = recorder([json({})]);
    const client = new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch });

    await expect(client.invoke("GET", "/Nodes/{nodeName}")).rejects.toThrow(
      "Missing required path parameter: nodeName"
    );
    expect(mock.calls).toHaveLength(0);
  });

  test("sends a JSON body for write operations and sets Content-Type", async () => {
    const mock = recorder([json({})]);
    const client = new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch });

    await client.invoke("POST", "/Faults/$/Cancel", {
      query: { OperationId: "abc", Force: false },
      body: { Reason: "test" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(call?.body).toBe('{"Reason":"test"}');
    expect(call?.url).toBe(
      "http://cluster.local/Faults/$/Cancel?OperationId=abc&Force=false&api-version=6.0"
    );
  });

  test("throws ApiError carrying the status and parsed error body", async () => {
    const mock = recorder([json({ Error: { Code: "InvalidArgument" } }, 400)]);
    const client = new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch });

    const failure = client.invoke("GET", "/Applications/{applicationId}", {
      pathParams: { applicationId: "myapp~app1" },
    });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect(error instanceof ApiError ? error.status : 0).toBe(400);
      expect(error instanceof ApiError ? error.body : null).toEqual({
        Error: { Code: "InvalidArgument" },
      });
    }
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const mock = recorder([json({ message: "busy" }, 503), json({ ok: true })]);
    const client = new OrchidClient({
      baseUrl: "http://cluster.local",
      fetch: mock.fetch,
      maxRetries: 1,
      baseDelayMs: 1,
    });

    const result = await client.invoke("GET", "/$/GetClusterHealth");

    expect(result).toEqual({ ok: true });
    expect(mock.calls).toHaveLength(2);
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://cluster.local" });
    expect(() => client.buildUrl("/Nodes")).toThrow("Unsupported protocol");
  });

  test("encodes path traversal sequences inside path parameters", async () => {
    const mock = recorder([json({})]);
    const client = new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch });

    await client.invoke("GET", "/Applications/{applicationId}", {
      pathParams: { applicationId: "../../etc/passwd" },
    });

    const call = mock.calls[0];
    expect(call?.url).toBe(
      "http://cluster.local/Applications/..%2F..%2Fetc%2Fpasswd?api-version=6.0"
    );
  });

  test("rejects CRLF inside header values", async () => {
    const mock = recorder([json({})]);
    const client = new OrchidClient({
      baseUrl: "http://cluster.local",
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.invoke("GET", "/Nodes")).rejects.toThrow("Invalid CRLF");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool with schema and handler per OpenAPI endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const [index, entry] of SDK_ENDPOINTS.entries()) {
      const tool = MCP_TOOLS[index];
      expect(tool?.method).toBe(entry.method);
      expect(tool?.path).toBe(entry.path);
      expect(tool?.operationId).toBe(entry.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });

  test("handler executes the SDK request and returns text content", async () => {
    const mock = recorder([json({ NodeStatus: "Up", Name: "_Node_0" })]);
    const server = createMcpServer(
      new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch })
    );

    const result = await server.callTool("get_node_info", { pathParams: { nodeName: "N0060" } });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({
      NodeStatus: "Up",
      Name: "_Node_0",
    });
    expect(mock.calls[0]?.url).toBe("http://cluster.local/Nodes/N0060?api-version=6.0");
  });

  test("strict schema rejects unknown input fields", async () => {
    const mock = recorder([json({})]);
    const server = createMcpServer(
      new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch })
    );

    const result = await server.callTool("get_node_info", { unexpected: true });

    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("unknown tool names produce an error result", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: "http://cluster.local" }));
    const result = await server.callTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: no_such_tool");
  });

  test("handler surfaces HTTP failures as error results", async () => {
    const mock = recorder([json({ Error: { Code: "NotFound" } }, 404)]);
    const server = createMcpServer(
      new OrchidClient({ baseUrl: "http://cluster.local", fetch: mock.fetch })
    );

    const result = await server.callTool("get_partition_info", {
      pathParams: { partitionId: "1daae3f5-7fd6-42e9-b1ba-8c05f873994d" },
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404: ")).toBe(true);
  });
});
