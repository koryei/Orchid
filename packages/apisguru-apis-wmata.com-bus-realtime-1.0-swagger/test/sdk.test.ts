import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WmataBusRealtimeClient,
  createClient,
  parseNextBusXml,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PredictionsInput,
  createJsonPredictionsTool,
  createXmlPredictionsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  apiKeyHeader: string | null;
}

const XML_BODY = `<?xml version="1.0" encoding="utf-8"?>
<NextBusResponse xmlns="http://www.wmata.com">
  <Predictions>
    <NextBusPrediction>
      <DirectionNum>0</DirectionNum>
      <DirectionText>North to Bwi - Thurgood Marshall Airport</DirectionText>
      <Minutes>8</Minutes>
      <RouteID>B30</RouteID>
      <TripID>6794838</TripID>
      <VehicleID>6217</VehicleID>
    </NextBusPrediction>
    <NextBusPrediction>
      <DirectionNum>1</DirectionNum>
      <DirectionText>South to Greenbelt Station</DirectionText>
      <Minutes>37</Minutes>
      <RouteID>B30</RouteID>
      <TripID>6794868</TripID>
      <VehicleID>6217</VehicleID>
    </NextBusPrediction>
  </Predictions>
  <StopName>Bwi Airport + Stop 2</StopName>
</NextBusResponse>`;

const JSON_BODY = JSON.stringify({
  Predictions: [
    {
      DirectionNum: "0",
      DirectionText: "North to Bwi - Thurgood Marshall Airport",
      Minutes: 8,
      RouteID: "B30",
      TripID: "6794838",
      VehicleID: "6217",
    },
    {
      DirectionNum: "1",
      DirectionText: "South to Greenbelt Station",
      Minutes: 37,
      RouteID: "B30",
      TripID: "6794868",
      VehicleID: "6217",
    },
  ],
  StopName: "Bwi Airport + Stop 2",
});

function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("Accept"),
      apiKeyHeader: headers.get("api_key"),
    });
    return queue.shift() ?? textResponse("unexpected call", 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover the XML and JSON prediction endpoints", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual(["GET /Predictions", "GET /json/jPredictions"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }

    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(["GET /Predictions", "GET /json/jPredictions"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_bus_predictions_xml")?.path).toBe("/Predictions");
    expect(findTool("get_bus_predictions_json")?.path).toBe("/json/jPredictions");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("parseNextBusXml", () => {
  test("extracts predictions, numeric minutes and the stop name", () => {
    const parsed = parseNextBusXml(XML_BODY);
    expect(parsed.StopName).toBe("Bwi Airport + Stop 2");
    expect(parsed.Predictions.length).toBe(2);
    expect(parsed.Predictions[0]?.Minutes).toBe(8);
    expect(parsed.Predictions[0]?.RouteID).toBe("B30");
    expect(parsed.Predictions[1]?.DirectionNum).toBe("1");
  });

  test("returns an empty prediction list for a document without predictions", () => {
    const parsed = parseNextBusXml("<NextBusResponse><StopName>Nowhere</StopName></NextBusResponse>");
    expect(parsed.Predictions).toEqual([]);
    expect(parsed.StopName).toBe("Nowhere");
  });
});

describe("WmataBusRealtimeClient", () => {
  test("getPredictions calls /Predictions with StopID and parses XML", async () => {
    const mock = makeFetch([textResponse(XML_BODY, 200, { "Content-Type": "text/xml" })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "test-key" });
    const result = await client.getPredictions({ StopID: "1001195" });

    expect(result.StopName).toBe("Bwi Airport + Stop 2");
    expect(result.Predictions.length).toBe(2);
    expect(result.Predictions[1]?.Minutes).toBe(37);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.apiKeyHeader).toBe("test-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.wmata.com");
    expect(url.pathname).toBe("/NextBusService.svc/Predictions");
    expect(url.searchParams.get("StopID")).toBe("1001195");
  });

  test("getPredictionsJson calls /json/jPredictions and normalizes the payload", async () => {
    const mock = makeFetch([textResponse(JSON_BODY, 200, { "Content-Type": "application/json" })]);
    const client = new WmataBusRealtimeClient({ fetch: mock.fetch });
    const result = await client.getPredictionsJson({ StopID: "1001195" });

    expect(result.StopName).toBe("Bwi Airport + Stop 2");
    expect(result.Predictions[0]?.Minutes).toBe(8);
    expect(result.Predictions[0]?.VehicleID).toBe("6217");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/NextBusService.svc/json/jPredictions");
    expect(url.searchParams.get("StopID")).toBe("1001195");
    expect(mock.calls[0]?.accept).toBe("application/json");
  });

  test("supports passing the API key as a query parameter", async () => {
    const mock = makeFetch([textResponse(JSON_BODY)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "query-key", apiKeyLocation: "query" });
    await client.getPredictionsJson({ StopID: "1001195" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("api_key")).toBe("query-key");
    expect(mock.calls[0]?.apiKeyHeader).toBeNull();
  });

  test("rejects a non-numeric StopID before requesting", async () => {
    const mock = makeFetch([textResponse(JSON_BODY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getPredictionsJson({ StopID: "abc" })).rejects.toThrow(
      "StopID must be a numeric regional stop ID"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      textResponse("rate limited", 429, { "Retry-After": "0" }),
      textResponse(JSON_BODY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getPredictionsJson({ StopID: "1001195" });

    expect(result.Predictions.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      textResponse("unavailable", 503),
      textResponse("unavailable", 503),
      textResponse(XML_BODY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPredictions({ StopID: "1001195" });

    expect(result.StopName).toBe("Bwi Airport + Stop 2");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the XML error message on a 400 without retrying", async () => {
    const mock = makeFetch([
      textResponse(
        "<Error><Message>Stop Id not specified, invalid, or does not exist.</Message></Error>",
        400
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPredictions({ StopID: "1001195" })).rejects.toThrow(
      "Stop Id not specified, invalid, or does not exist."
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 JSON response is malformed", async () => {
    const mock = makeFetch([textResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPredictionsJson({ StopID: "1001195" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([textResponse(JSON_BODY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getPredictionsJson({ StopID: "1001195" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_bus_predictions_xml handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([textResponse(XML_BODY)]);
    const tool = createXmlPredictionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ StopID: "1001195" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Predictions.length).toBe(2);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/NextBusService.svc/Predictions");
  });

  test("get_bus_predictions_json handler forwards the stop id", async () => {
    const mock = makeFetch([textResponse(JSON_BODY)]);
    const tool = createJsonPredictionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ StopID: "1001195" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.StopName).toBe("Bwi Airport + Stop 2");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("StopID")).toBe("1001195");
  });

  test("the prediction schema rejects bad stop ids and unknown properties", () => {
    expect(PredictionsInput.safeParse({ StopID: "abc" }).success).toBe(false);
    expect(PredictionsInput.safeParse({}).success).toBe(false);
    expect(PredictionsInput.safeParse({ StopID: "1001195", unexpected: true }).success).toBe(false);
  });
});
