import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

interface Recorded {
  url: URL;
}

function recordingFetch(body: unknown = { value: "ok" }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push({ url: new URL(input instanceof Request ? input.url : String(input)) });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("date serialisation and remaining operations", () => {
  test("serialises Date path parameters as ISO-8601", async () => {
    const recorder = recordingFetch({ items: [] });
    const client = new OrchidClient({ fetch: recorder.fetch });
    await client.getLordsByType(new Date("2024-02-01T00:00:00.000Z"));
    expect(recorder.calls[0]?.url.pathname).toBe(
      `/api/Parties/LordsByType/${encodeURIComponent("2024-02-01T00:00:00.000Z")}`
    );
  });

  test("serialises Date query parameters as ISO-8601", async () => {
    const recorder = recordingFetch({ items: [] });
    const client = new OrchidClient({ fetch: recorder.fetch });
    await client.searchHistoricalMembers({ dateToSearchFor: new Date("2020-05-06T00:00:00.000Z"), take: 2 });
    const url = recorder.calls[0]?.url;
    expect(url?.pathname).toBe("/api/Members/SearchHistorical");
    expect(url?.searchParams.get("dateToSearchFor")).toBe("2020-05-06T00:00:00.000Z");
    expect(url?.searchParams.get("take")).toBe("2");
  });

  test("fills two placeholders for the state-of-the-parties endpoint", async () => {
    const recorder = recordingFetch({ items: [] });
    const client = new OrchidClient({ fetch: recorder.fetch });
    await client.getStateOfTheParties(2, "2024-01-01");
    expect(recorder.calls[0]?.url.pathname).toBe("/api/Parties/StateOfTheParties/2/2024-01-01");
  });

  test("returns the raw response for the department logo", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response("png", { status: 200, headers: { "Content-Type": "image/png" } });
    const client = new OrchidClient({ fetch: fetchImpl });
    const response = await client.getDepartmentLogo(12);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
  });

  test("forwards reference filters to the answering bodies endpoint", async () => {
    const recorder = recordingFetch([{ id: 1, name: "Body" }]);
    const client = new OrchidClient({ fetch: recorder.fetch });
    const bodies = await client.listAnsweringBodies({ id: 3, nameContains: "Home" });
    expect(bodies).toHaveLength(1);
    const url = recorder.calls[0]?.url;
    expect(url?.pathname).toBe("/api/Reference/AnsweringBodies");
    expect(url?.searchParams.get("id")).toBe("3");
    expect(url?.searchParams.get("nameContains")).toBe("Home");
  });

  test("keeps an explicit webVersion for the portrait endpoint", async () => {
    const fetchImpl: FetchLike = async (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      expect(url.searchParams.get("webVersion")).toBe("false");
      return new Response("img", { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.getMemberPortrait(1, { webVersion: false });
  });
});
