import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudWatchClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  parseXmlResponse,
  serializeQuery,
  type FetchLike,
} from "../src/index";

/** A recorded request made through the injected fetch. */
interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly body: string | null;
  readonly headers: Headers;
}

function parseBody(body: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!body) return out;
  for (const [key, value] of new URLSearchParams(body)) out[key] = value;
  return out;
}

/** Stateful mock HTTP transport standing in for the CloudWatch service. */
function createMockTransport(handler: (request: RecordedRequest, attempt: number) => Response) {
  const requests: RecordedRequest[] = [];
  const counts = new Map<string, number>();
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const body = typeof init?.body === "string" ? init.body : null;
    const request: RecordedRequest = {
      url,
      method: init?.method ?? "GET",
      body,
      headers: new Headers(init?.headers),
    };
    requests.push(request);
    const action = url.searchParams.get("Action") ?? parseBody(body).Action ?? "unknown";
    const attempt = (counts.get(action) ?? 0) + 1;
    counts.set(action, attempt);
    return handler(request, attempt);
  };
  return { fetchFn, requests, counts };
}

function xml(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/xml", ...headers },
  });
}

const describeAlarmsXml = `<DescribeAlarmsResponse xmlns="http://monitoring.amazonaws.com/doc/2010-08-01/">
  <DescribeAlarmsResult>
    <MetricAlarms>
      <member>
        <AlarmName>cpu-high</AlarmName>
        <StateValue>ALARM</StateValue>
      </member>
      <member>
        <AlarmName>disk-full</AlarmName>
        <StateValue>OK</StateValue>
      </member>
    </MetricAlarms>
    <NextToken>page-2</NextToken>
  </DescribeAlarmsResult>
  <ResponseMetadata><RequestId>req-1</RequestId></ResponseMetadata>
</DescribeAlarmsResponse>`;

describe("SDK_ENDPOINTS parity", () => {
  test("covers every CloudWatch operation with both GET and POST", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(SDK_ENDPOINTS.length).toBe(76);
    expect(keys.has("GET /#Action=PutMetricData")).toBe(true);
    expect(keys.has("POST /#Action=PutMetricData")).toBe(true);
    expect(keys.has("GET /#Action=UntagResource")).toBe(true);
    expect(keys.has("POST /#Action=UntagResource")).toBe(true);
  });
});

describe("serializeQuery", () => {
  test("encodes scalars, arrays and nested structures using Query protocol syntax", () => {
    const params = serializeQuery("PutMetricData", {
      Namespace: "Custom/App",
      MetricData: [
        {
          MetricName: "Latency",
          Value: 12.5,
          Dimensions: [{ Name: "Host", Value: "web-1" }],
        },
      ],
    });
    expect(params.get("Action")).toBe("PutMetricData");
    expect(params.get("Version")).toBe("2010-08-01");
    expect(params.get("Namespace")).toBe("Custom/App");
    expect(params.get("MetricData.member.1.MetricName")).toBe("Latency");
    expect(params.get("MetricData.member.1.Value")).toBe("12.5");
    expect(params.get("MetricData.member.1.Dimensions.member.1.Name")).toBe("Host");
    expect(params.get("MetricData.member.1.Dimensions.member.1.Value")).toBe("web-1");
  });
});

describe("parseXmlResponse", () => {
  test("converts XML results to JSON objects and arrays", () => {
    const parsed = parseXmlResponse(describeAlarmsXml);
    const result = parsed.DescribeAlarmsResult as Record<string, unknown>;
    expect(result).toBeDefined();
    const alarms = result.MetricAlarms as Record<string, unknown>[];
    expect(Array.isArray(alarms)).toBe(true);
    expect(alarms.length).toBe(2);
    expect(alarms[0]?.AlarmName).toBe("cpu-high");
    expect(result.NextToken).toBe("page-2");
  });
});

describe("CloudWatchClient", () => {
  test("POSTs DescribeAlarms with query-encoded parameters and parses the XML response", async () => {
    const transport = createMockTransport(() => xml(describeAlarmsXml));
    const client = new CloudWatchClient({ region: "eu-west-1", fetch: transport.fetchFn });

    const response = await client.call("DescribeAlarms", { StateValue: "ALARM" });
    expect((response.DescribeAlarmsResult as Record<string, unknown>).NextToken).toBe("page-2");

    const request = transport.requests[0];
    expect(request).toBeDefined();
    expect(request?.method).toBe("POST");
    expect(request?.url.host).toBe("monitoring.eu-west-1.amazonaws.com");
    expect(request?.url.pathname).toBe("/");
    expect(request?.headers.get("Content-Type")).toBe(
      "application/x-www-form-urlencoded; charset=utf-8"
    );
    const body = parseBody(request?.body ?? null);
    expect(body.Action).toBe("DescribeAlarms");
    expect(body.Version).toBe("2010-08-01");
    expect(body.StateValue).toBe("ALARM");
  });

  test("supports the GET form declared by the OpenAPI document", async () => {
    const transport = createMockTransport(() =>
      xml(
        "<GetDashboardResponse><GetDashboardResult><DashboardName>ops</DashboardName></GetDashboardResult></GetDashboardResponse>"
      )
    );
    const client = new CloudWatchClient({ fetch: transport.fetchFn });

    const response = await client.get("GetDashboard", { DashboardName: "ops" });
    expect((response.GetDashboardResult as Record<string, unknown>).DashboardName).toBe("ops");
    const request = transport.requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.body).toBeNull();
    expect(request?.url.searchParams.get("Action")).toBe("GetDashboard");
    expect(request?.url.searchParams.get("DashboardName")).toBe("ops");
  });

  test("retries throttled requests honouring Retry-After and then succeeds", async () => {
    const transport = createMockTransport((_request, attempt) =>
      attempt === 1
        ? xml(
            "<ErrorResponse><Error><Code>Throttling</Code><Message>slow down</Message></Error></ErrorResponse>",
            429,
            { "Retry-After": "0" }
          )
        : xml("<ListMetricsResponse><ListMetricsResult><Metrics/></ListMetricsResult></ListMetricsResponse>")
    );
    const client = new CloudWatchClient({
      fetch: transport.fetchFn,
      baseDelayMs: 1,
      maxRetries: 2,
    });

    const result = await client.call("ListMetrics", {});
    expect(result.ListMetricsResult).toBeDefined();
    expect(transport.requests.length).toBe(2);
  });

  test("throws a typed ApiError with the AWS error code for non-retryable failures", async () => {
    const transport = createMockTransport(() =>
      xml(
        "<ErrorResponse><Error><Code>ResourceNotFound</Code><Message>no such alarm</Message></Error></ErrorResponse>",
        404
      )
    );
    const client = new CloudWatchClient({ fetch: transport.fetchFn, maxRetries: 0 });

    await expect(client.call("DeleteAlarms", { AlarmNames: ["missing"] })).rejects.toBeInstanceOf(
      ApiError
    );
    await expect(client.call("DeleteAlarms", { AlarmNames: ["missing"] })).rejects.toMatchObject({
      status: 404,
      code: "ResourceNotFound",
      message: "no such alarm",
    });
  });

  test("aborts in-flight requests when the caller signal fires", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), {
          once: true,
        });
      });
    const client = new CloudWatchClient({ fetch: hangingFetch, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.call("DescribeAlarms", {}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const transport = createMockTransport(() => xml("<Response/>"));
    const client = new CloudWatchClient({ fetch: transport.fetchFn, maxRetries: 0 });
    await expect(
      client.call("ListMetrics", {}, { headers: { "X-Evil": "value\r\nInjected: 1" } })
    ).rejects.toThrow("CRLF");
  });
});

describe("MCP tools", () => {
  test("exposes a strict Zod schema and handler for every SDK endpoint", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("handler validates input and executes the SDK request", async () => {
    const transport = createMockTransport(() =>
      xml(
        "<PutMetricDataResponse><ResponseMetadata><RequestId>r-9</RequestId></ResponseMetadata></PutMetricDataResponse>"
      )
    );
    const server = createMcpServer(new CloudWatchClient({ fetch: transport.fetchFn }));

    const result = await server.callTool("post_put_metric_data", {
      Namespace: "Custom/App",
      MetricData: [{ MetricName: "Latency", Value: 3 }],
    });
    expect(result.isError).toBeFalsy();
    expect(result.content[0]?.text).toContain("r-9");
    const request = transport.requests[0];
    expect(request?.method).toBe("POST");
    expect(parseBody(request?.body ?? null).Action).toBe("PutMetricData");
  });

  test("handler reports schema violations without calling the service", async () => {
    const transport = createMockTransport(() => xml("<Response/>"));
    const server = createMcpServer(new CloudWatchClient({ fetch: transport.fetchFn }));

    const result = await server.callTool("post_put_metric_alarm", {
      AlarmName: "cpu-high",
      ComparisonOperator: "GreaterThanThreshold",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(transport.requests.length).toBe(0);
  });

  test("handler surfaces transport errors as MCP error results", async () => {
    const transport = createMockTransport(() =>
      xml(
        "<ErrorResponse><Error><Code>InternalServiceFault</Code><Message>boom</Message></Error></ErrorResponse>",
        500
      )
    );
    const server = createMcpServer(
      new CloudWatchClient({ fetch: transport.fetchFn, maxRetries: 0 })
    );

    const result = await server.callTool("post_list_metrics", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("boom");
  });

  test("unknown tool names yield an error result", async () => {
    const server = createMcpServer(
      new CloudWatchClient({ fetch: async () => xml("<Response/>") })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
