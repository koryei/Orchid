import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { attempt, chaosServer, jsonStep, type ChaosServer, type Step } from "./support/chaos";

let server: ChaosServer | undefined;

function start(plan: (path: string, call: number) => Step): ChaosServer {
  server = chaosServer(plan);
  return server;
}

afterEach(() => {
  server?.stop();
  server = undefined;
});

function clientFor(target: ChaosServer, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: target.url, baseDelayMs: 5, ...options });
}

const COMPANY = "/v2/tier2/acme/company";
const AREAS = "/v2/tier2/acme/area/areas";

describe("chaos: rate limits and transient outages", () => {
  test("retries a 429 rate limit and honours Retry-After", async () => {
    const target = start((_path, call) =>
      call === 1 ? jsonStep({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonStep({ OID: "c1" })
    );
    await expect(clientFor(target).getCompany({ shortName: "acme" })).resolves.toEqual({ OID: "c1" });
    expect(target.pathCount(COMPANY)).toBe(2);
  });

  test("retries the 502, 503 and 504 gateway family in order", async () => {
    const statuses = [502, 503, 504];
    const target = start((_path, call) => {
      const status = statuses[call - 1];
      return status === undefined ? jsonStep({ Count: 0, Data: [] }) : jsonStep({ message: "gateway" }, status);
    });
    await expect(clientFor(target, { maxRetries: 3 }).listAreas({ shortName: "acme", offset: 0, count: 5 })).resolves.toEqual({
      Count: 0,
      Data: [],
    });
    expect(target.pathCount(AREAS)).toBe(4);
  });

  test("raises ApiError with the last transient status when retries are exhausted", async () => {
    const target = start(() => jsonStep({ message: "down" }, 503));
    const error = await attempt(clientFor(target, { maxRetries: 2 }).getCompany({ shortName: "acme" }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(target.pathCount(COMPANY)).toBe(3);
  });

  test("does not retry a 500 server error", async () => {
    const target = start(() => jsonStep({ message: "boom" }, 500));
    const error = await attempt(clientFor(target, { maxRetries: 3 }).getCompany({ shortName: "acme" }));
    expect(error instanceof ApiError ? error.status : 0).toBe(500);
    expect(target.pathCount(COMPANY)).toBe(1);
  });

  test("does not retry an unauthenticated 401 without a refresh handler", async () => {
    const target = start(() => jsonStep({ message: "bad key" }, 401));
    await attempt(clientFor(target, { maxRetries: 3 }).getCompany({ shortName: "acme" }));
    expect(target.pathCount(COMPANY)).toBe(1);
  });

  test("honours a Retry-After HTTP date instead of the base delay", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const target = start((_path, call) =>
      call === 1 ? jsonStep({}, 429, { "Retry-After": past }) : jsonStep({ OID: "c1" })
    );
    const started = performance.now();
    await clientFor(target, { baseDelayMs: 1000 }).getCompany({ shortName: "acme" });
    expect(performance.now() - started).toBeLessThan(400);
  });

  test("replays the API key header on every retry attempt", async () => {
    const target = start((_path, call) =>
      call === 1 ? jsonStep({}, 429, { "Retry-After": "0" }) : jsonStep({ OID: "c1" })
    );
    await clientFor(target, { apiKey: "k-123" }).getCompany({ shortName: "acme" });
    expect(target.log).toHaveLength(2);
    expect(target.log.every((entry) => entry.headers["apikey"] === "k-123")).toBe(true);
  });

  test("replays the request body when retrying a POST", async () => {
    const target = start((_path, call) => (call === 1 ? jsonStep({}, 503) : jsonStep(true)));
    const booked = await clientFor(target).makeViewingBooking(
      {
        shortName: "acme",
        forename: "Ada",
        surname: "Lovelace",
        mobilePhone: "0123456789",
        emailAddress: "ada@example.test",
        propertyIDsToView: ["p1"],
      },
      { Start: "a", End: "b", StaffName: "Staff", StaffID: "s1" }
    );
    expect(booked).toBe(true);
    expect(target.log).toHaveLength(2);
    expect(target.log[1]?.method).toBe("POST");
    expect(target.log[1]?.body).toBe(target.log[0]?.body);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging response after the configured timeout", async () => {
    const target = start(() => ({ status: 200, body: "{}", delayMs: 400 }));
    const error = await attempt(clientFor(target, { timeoutMs: 30, maxRetries: 0 }).getCompany({ shortName: "acme" }));
    expect(error.message).toContain("timed out");
  });

  test("retries a timeout before giving up", async () => {
    const target = start(() => ({ status: 200, body: "{}", delayMs: 400 }));
    const error = await attempt(clientFor(target, { timeoutMs: 30, maxRetries: 1 }).getCompany({ shortName: "acme" }));
    expect(error.message).toContain("timed out");
    expect(target.pathCount(COMPANY)).toBe(2);
  });

  test("stops retrying as soon as the caller aborts", async () => {
    const target = start(() => ({ status: 200, body: "{}", delayMs: 300 }));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const error = await attempt(
      clientFor(target, { maxRetries: 5 }).getCompany({ shortName: "acme" }, { signal: controller.signal })
    );
    expect(error.message.toLowerCase()).toContain("abort");
    expect(target.pathCount(COMPANY)).toBe(1);
  });

  test("retries connection failures before giving up", async () => {
    const target = start(() => jsonStep({}));
    const client = clientFor(target, { maxRetries: 2 });
    target.stop();
    server = undefined;
    const error = await attempt(client.getCompany({ shortName: "acme" }));
    expect(error).toBeInstanceOf(Error);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON with an ApiError carrying the raw text", async () => {
    const target = start(() => ({ status: 200, body: "{not-json", headers: { "Content-Type": "application/json" } }));
    const error = await attempt(clientFor(target).getCompany({ shortName: "acme" }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("{not-json");
      expect(error.message).toContain("Malformed JSON");
    }
  });

  test("resolves an empty 204 response to undefined", async () => {
    const target = start(() => ({ status: 204 }));
    await expect(clientFor(target).getCompany({ shortName: "acme" })).resolves.toBeUndefined();
  });

  test("resolves an empty 200 body to undefined", async () => {
    const target = start(() => ({ status: 200, body: "" }));
    await expect(clientFor(target).getCompany({ shortName: "acme" })).resolves.toBeUndefined();
  });

  test("returns an empty download for a 204 with no content type", async () => {
    const target = start(() => ({ status: 204 }));
    const download = await clientFor(target).getPhotoDownload({ shortName: "acme", photoID: "ph1" });
    expect(download.contentType).toBe("application/octet-stream");
    expect(download.bytes.byteLength).toBe(0);
  });

  test("streams binary download bytes with the server content type", async () => {
    const target = start(() => ({ status: 200, body: "PNG", headers: { "Content-Type": "image/png" } }));
    const download = await clientFor(target).getPhotoDownload({ shortName: "acme", photoID: "ph1" });
    expect(download.contentType).toBe("image/png");
    expect(download.bytes.byteLength).toBe(3);
  });

  test("surfaces a chaos outage through an MCP tool result", async () => {
    const target = start(() => jsonStep({ message: "down" }, 503));
    const mcp = createMcpServer(clientFor(target, { maxRetries: 0 }));
    const result = await mcp.callTool("get_company", { shortName: "acme" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });
});
