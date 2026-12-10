/**
 * Batched parsing of an already buffered Mercure event stream.
 *
 * The subscription tool of the MCP server receives the whole stream text from
 * the SDK, so it needs to re-parse that text into events without touching the
 * network again.
 */
import { parseEventStream, type ServerSentEvent } from "./sse.js";

/**
 * Parse a complete `text/event-stream` body into its events.
 *
 * A trailing event without the final blank line is still dispatched, matching
 * the behaviour of a stream that closes right after its last field.
 */
export function collectEvents(stream: string): ServerSentEvent[] {
  const events: ServerSentEvent[] = [];
  const remainder = parseEventStream(stream, (event) => events.push(event));
  if (remainder.trim().length > 0) {
    parseEventStream(`${remainder}\n\n`, (event) => events.push(event));
  }
  return events;
}
