import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
  ENDPOINT_ROWS,
  LambdaClient,
  SDK_ENDPOINTS,
  createClient,
  pathParameterNames,
} from "../src/client.js";
import { LambdaMcpServer, MCP_TOOLS, schemaForPath } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);
      const body = await request.text();
      recorded.push({ method: request.method, path, query: url.search, body });
      if (path === "/2016-08-19/account-settings/") {
        return Response.json({ AccountLimit: { TotalCodeSize: 1 }, AccountUsage: { FunctionCount: 2 } });
      }
      if (path === "/2015-03-31/functions/") {
        return Response.json({ Functions: [{ FunctionName: "alpha" }] });
      }
      if (path === "/2015-03-31/functions/alpha") {
        return Response.json({ Configuration: { FunctionName: "alpha", Runtime: "nodejs18.x" } });
      }
      if (path === "/2015-03-31/functions/alpha/invocations") {
        return new Response('{"statusCode":200}', { headers: { "content-type": "application/json" } });
      }
      if (path === "/2017-03-31/tags/arn:aws:lambda:us-east-1:123456789012:function:alpha") {
        return Response.json({ Tags: { env: "test" } });
      }
      if (path === "/2018-10-31/layers/demo/versions/3") {
        return Response.json({ LayerVersionArn: "arn:aws:lambda:us-east-1:123456789012:layer:demo:3" });
      }
      return new Response(JSON.stringify({ message: "missing route", path }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint table", () => {
  test("exposes a unique operationId and a resolved path for every row", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
  });

  test("extracts path placeholder names in order", () => {
    expect(pathParameterNames("/2018-10-31/layers/{LayerName}/versions/{VersionNumber}")).toEqual([
      "LayerName",
      "VersionNumber",
    ]);
    expect(pathParameterNames("/2016-08-19/account-settings/")).toEqual([]);
  });
});

describe("LambdaClient over a live mock HTTP server", () => {
  test("GET /2016-08-19/account-settings/ returns parsed JSON", async () => {
    const client = createClient({ baseUrl });
    const response = await client.request("GET", "/2016-08-19/account-settings/");
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const data = response.data as { AccountUsage: { FunctionCount: number } };
    expect(data.AccountUsage.FunctionCount).toBe(2);
  });

  test("dispatches by operationId and interpolates path parameters", async () => {
    const client = new LambdaClient({ baseUrl });
    const response = await client.call("GetFunction", { pathParams: { FunctionName: "alpha" } });
    expect(response.status).toBe(200);
    const data = response.data as { Configuration: { FunctionName: string } };
    expect(data.Configuration.FunctionName).toBe("alpha");
    expect(recorded.some((entry) => entry.path === "/2015-03-31/functions/alpha")).toBe(true);
  });

  test("serializes a JSON body on POST requests", async () => {
    const client = createClient({ baseUrl });
    const response = await client.call("Invoke", {
      pathParams: { FunctionName: "alpha" },
      body: { Payload: '{"hello":"world"}' },
      headers: { "x-amz-invocation-type": "RequestResponse" },
    });
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ statusCode: 200 });
    const entry = recorded.find((item) => item.path === "/2015-03-31/functions/alpha/invocations");
    expect(entry?.method).toBe("POST");
    expect(entry?.body).toBe('{"Payload":"{\\"hello\\":\\"world\\"}"}');
  });

  test("encodes query parameters and URL-encodes path segments", async () => {
    const client = createClient({ baseUrl });
    await client.call("ListFunctions", { query: { MaxItems: 5, FunctionVersion: "ALL" } });
    const entry = recorded.find((item) => item.path === "/2015-03-31/functions/");
    expect(entry?.query).toContain("MaxItems=5");
    expect(entry?.query).toContain("FunctionVersion=ALL");

    const arn = "arn:aws:lambda:us-east-1:123456789012:function:alpha";
    const tagResponse = await client.call("ListTags", { pathParams: { ARN: arn } });
    expect(tagResponse.status).toBe(200);
    expect(tagResponse.data).toEqual({ Tags: { env: "test" } });
    const tagEntry = recorded.find((item) => item.path === `/2017-03-31/tags/${arn}`);
    expect(tagEntry?.path).toBe(`/2017-03-31/tags/${arn}`);
    expect(client.buildUrl("/2017-03-31/tags/{ARN}", { pathParams: { ARN: arn } }).pathname).toContain("%3A");
  });

  test("applies #fragment defaults as query parameters", async () => {
    const client = createClient({ baseUrl });
    await client.call("GetLayerVersionByArn", { query: { Arn: "arn:aws:lambda:us-east-1:1:layer:demo:3" } });
    const entry = recorded.find((item) => item.path === "/2018-10-31/layers");
    expect(entry?.query).toContain("find=LayerVersion");
    expect(entry?.query).toContain("Arn=");
  });

  test("rejects a request when a path parameter is missing", async () => {
    const client = createClient({ baseUrl });
    await expect(client.call("GetFunction")).rejects.toThrow("missing path parameter: FunctionName");
  });
});

describe("MCP tool table", () => {
  test("builds one tool per endpoint with a safeParse schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schemaForPath requires every path placeholder", () => {
    const schema = schemaForPath("/2018-10-31/layers/{LayerName}/versions/{VersionNumber}");
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ LayerName: "demo", VersionNumber: 3 }).success).toBe(true);
  });

  test("callTool validates arguments and executes the handler", async () => {
    const mcp = new LambdaMcpServer(new LambdaClient({ baseUrl }));
    const response = await mcp.callTool("GetLayerVersion", { LayerName: "demo", VersionNumber: 3 });
    expect(response.status).toBe(200);
    const data = response.data as { LayerVersionArn: string };
    expect(data.LayerVersionArn).toContain("layer:demo:3");
    await expect(mcp.callTool("GetLayerVersion", { LayerName: "demo" })).rejects.toThrow("invalid arguments");
  });

  test("callTool rejects unknown tool names", async () => {
    const mcp = new LambdaMcpServer(new LambdaClient({ baseUrl }));
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
    await expect(mcp.callTool("NotARealOperation", {})).rejects.toThrow("unknown MCP tool");
  });
});
