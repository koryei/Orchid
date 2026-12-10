import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LambdaClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const functionArn = "arn:aws:lambda:us-east-1:123456789012:function:hello-world";
const roleArn = "arn:aws:iam::123456789012:role/lambda-exec";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(OPERATION_IDS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain("POST /2014-11-13/event-source-mappings/");
    expect(keys).toContain("GET /2014-11-13/functions/{FunctionName}");
    expect(keys).toContain("DELETE /2014-11-13/event-source-mappings/{UUID}");
    expect(keys).toContain(
      "PUT /2014-11-13/functions/{FunctionName}#Runtime&Role&Handler&Mode"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LambdaClient", () => {
  test("getFunction resolves the path template and parses the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Configuration: {
          FunctionName: "hello-world",
          FunctionARN: functionArn,
          Runtime: "nodejs",
          Handler: "index.handler",
          Timeout: 3,
          MemorySize: 128,
        },
        Code: {
          RepositoryType: "S3",
          Location: "https://s3.example.test/hello-world.zip",
        },
      })
    );
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.getFunction({ FunctionName: "hello-world" });
    expect(result.Configuration?.FunctionARN).toBe(functionArn);
    expect(result.Configuration?.Runtime).toBe("nodejs");
    expect(result.Code?.Location).toBe("https://s3.example.test/hello-world.zip");

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://lambda.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/2014-11-13/functions/hello-world");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listFunctions forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ NextMarker: "next", Functions: [{ FunctionName: "hello-world" }] })
    );
    const client = new LambdaClient({ fetch });
    const result = await client.listFunctions({ MaxItems: 25, Marker: "cursor" });
    expect(result.NextMarker).toBe("next");
    expect(result.Functions?.[0]?.FunctionName).toBe("hello-world");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/2014-11-13/functions/");
    expect(url.searchParams.get("MaxItems")).toBe("25");
    expect(url.searchParams.get("Marker")).toBe("cursor");
  });

  test("addEventSource posts the JSON request body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        UUID: "uuid-1",
        BatchSize: 100,
        EventSource: "arn:aws:kinesis:us-east-1:123456789012:stream/events",
        FunctionName: "hello-world",
        IsActive: true,
        Status: "OK",
      })
    );
    const client = new LambdaClient({ fetch });
    const result = await client.addEventSource({
      EventSource: "arn:aws:kinesis:us-east-1:123456789012:stream/events",
      FunctionName: "hello-world",
      Role: roleArn,
      BatchSize: 100,
      Parameters: { InitialPositionInStream: "LATEST" },
    });
    expect(result.UUID).toBe("uuid-1");
    expect(result.IsActive).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      EventSource: "arn:aws:kinesis:us-east-1:123456789012:stream/events",
      FunctionName: "hello-world",
      Role: roleArn,
      BatchSize: 100,
      Parameters: { InitialPositionInStream: "LATEST" },
    });
  });

  test("updateFunctionConfiguration sends configuration as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FunctionName: "hello-world", Timeout: 10, MemorySize: 256 })
    );
    const client = new LambdaClient({ fetch });
    const result = await client.updateFunctionConfiguration(
      { FunctionName: "hello-world" },
      { Timeout: 10, MemorySize: 256, Handler: "index.handler" }
    );
    expect(result.Timeout).toBe(10);
    expect(result.MemorySize).toBe(256);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/2014-11-13/functions/hello-world/configuration");
    expect(url.searchParams.get("Timeout")).toBe("10");
    expect(url.searchParams.get("MemorySize")).toBe("256");
    expect(url.searchParams.get("Handler")).toBe("index.handler");
  });

  test("uploadFunction combines query parameters with the zip body", async () => {
    const { fetch, calls } = mockFetch(() => json({ FunctionName: "hello-world", CodeSize: 512 }));
    const client = new LambdaClient({ fetch });
    const result = await client.uploadFunction(
      { FunctionName: "hello-world" },
      { Runtime: "nodejs", Role: roleArn, Handler: "index.handler", Mode: "event" },
      { FunctionZip: "UEsDBAoAAAAAAA==" }
    );
    expect(result.CodeSize).toBe(512);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/2014-11-13/functions/hello-world");
    expect(url.searchParams.get("Runtime")).toBe("nodejs");
    expect(url.searchParams.get("Mode")).toBe("event");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ FunctionZip: "UEsDBAoAAAAAAA==" });
  });

  test("invokeAsync posts the payload and returns the 202 status", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: 202 }, 202));
    const client = new LambdaClient({ fetch });
    const result = await client.invokeAsync(
      { FunctionName: "hello-world" },
      { InvokeArgs: JSON.stringify({ ping: "pong" }) }
    );
    expect(result.Status).toBe(202);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/2014-11-13/functions/hello-world/invoke-async/"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      InvokeArgs: JSON.stringify({ ping: "pong" }),
    });
  });

  test("deleteFunction and removeEventSource resolve to an empty object on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new LambdaClient({ fetch });
    await expect(client.deleteFunction({ FunctionName: "hello-world" })).resolves.toEqual({});
    await expect(client.removeEventSource({ UUID: "uuid-1" })).resolves.toEqual({});
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/2014-11-13/functions/hello-world");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/2014-11-13/event-source-mappings/uuid-1");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("getEventSource and listEventSources hit the event source mapping paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ UUID: "uuid-1", Status: "OK" }) : json({ EventSources: [{ UUID: "uuid-1" }] })
    );
    const client = new LambdaClient({ fetch });
    const one = await client.getEventSource({ UUID: "uuid-1" });
    expect(one.Status).toBe("OK");
    const list = await client.listEventSources({ FunctionName: "hello-world", MaxItems: 5 });
    expect(list.EventSources?.[0]?.UUID).toBe("uuid-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/2014-11-13/event-source-mappings/uuid-1");
    const listUrl = new URL(calls[1]?.url ?? "");
    expect(listUrl.pathname).toBe("/2014-11-13/event-source-mappings/");
    expect(listUrl.searchParams.get("FunctionName")).toBe("hello-world");
    expect(listUrl.searchParams.get("MaxItems")).toBe("5");
  });

  test("getFunctionConfiguration returns the configuration payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FunctionName: "hello-world", ConfigurationId: "cfg-1", MemorySize: 128 })
    );
    const client = new LambdaClient({ fetch });
    const result = await client.getFunctionConfiguration({ FunctionName: "hello-world" });
    expect(result.ConfigurationId).toBe("cfg-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/2014-11-13/functions/hello-world/configuration"
    );
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new LambdaClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/2014-11-13/functions/{FunctionName}", { FunctionName: "fn" }, {
      Marker: "m",
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/2014-11-13/functions/fn");
    expect(url.searchParams.get("Marker")).toBe("m");
    expect(() => new LambdaClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new LambdaClient({ fetch });
    await expect(client.getFunction({ FunctionName: "../../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getFunction({ FunctionName: "a/b" })).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/2014-11-13/functions/{FunctionName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new LambdaClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listFunctions()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ Functions: [{ FunctionName: "hello-world" }] })
    );
    const client = new LambdaClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFunctions()).resolves.toEqual({
      Functions: [{ FunctionName: "hello-world" }],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ Type: "User", Message: "not found" }, 404));
    const client = new LambdaClient({ fetch, maxRetries: 3 });
    const error = await client
      .getFunction({ FunctionName: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ Type: "User", Message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "down" }, 503));
    const client = new LambdaClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFunctions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LambdaClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listFunctions({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Functions: [{ FunctionName: "hello-world" }] })
        : json({ FunctionName: "hello-world", Timeout: 3 })
    );
    const tools = createMcpTools(new LambdaClient({ fetch }));
    const listFunctions = tools.find((entry) => entry.name === "list_functions");
    const getConfiguration = tools.find((entry) => entry.name === "get_function_configuration");
    if (!listFunctions || !getConfiguration) {
      throw new Error("MCP tools missing");
    }
    const listed = await listFunctions.handler({ MaxItems: 10 });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({
      Functions: [{ FunctionName: "hello-world" }],
    });
    const configured = await getConfiguration.handler({ FunctionName: "hello-world" });
    expect(configured.isError).toBeUndefined();
    expect(JSON.parse(configured.content[0]?.text ?? "{}")).toEqual({
      FunctionName: "hello-world",
      Timeout: 3,
    });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("MaxItems")).toBe("10");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/2014-11-13/functions/hello-world/configuration"
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Message: "boom" }, 500));
    const server = createMcpServer(new LambdaClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("delete_function", { FunctionName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("delete_function", { FunctionName: "hello-world" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("invoke_async tool wires the invoke payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: 202 }, 202));
    const server = createMcpServer(new LambdaClient({ fetch }));
    const result = await server.callTool("invoke_async", {
      FunctionName: "hello-world",
      InvokeArgs: '{"hello":"world"}',
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ Status: 202 });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ InvokeArgs: '{"hello":"world"}' });
  });

  test("upload_function tool splits query parameters from the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ FunctionName: "hello-world", CodeSize: 42 }));
    const server = createMcpServer(new LambdaClient({ fetch }));
    const result = await server.callTool("upload_function", {
      FunctionName: "hello-world",
      Runtime: "nodejs",
      Role: roleArn,
      Handler: "index.handler",
      Mode: "event",
      FunctionZip: "UEsDBAoAAAAAAA==",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Runtime")).toBe("nodejs");
    expect(url.searchParams.get("Handler")).toBe("index.handler");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ FunctionZip: "UEsDBAoAAAAAAA==" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new LambdaClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
