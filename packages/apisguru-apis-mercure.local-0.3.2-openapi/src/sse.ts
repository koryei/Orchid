/**
 * Server-Sent Events parsing for Mercure subscription streams.
 *
 * The Mercure subscription endpoint answers with `text/event-stream`, so the
 * SDK needs an incremental parser that tolerates chunk boundaries splitting any
 * line or event separator.
 */

/** One event parsed from a `text/event-stream` response. */
export interface ServerSentEvent {
  data: string;
  event?: string;
  id?: string;
  retry?: number;
}

/** Separator between two SSE events. */
const EVENT_SEPARATOR = "\n\n";

/**
 * Parse as many complete events as `buffer` holds, dispatching each of them to
 * `onEvent`, and return the unconsumed remainder.
 */
export function parseEventStream(buffer: string, onEvent: (event: ServerSentEvent) => void): string {
  let rest = buffer;
  let separator = rest.indexOf(EVENT_SEPARATOR);
  while (separator >= 0) {
    const block = rest.slice(0, separator);
    rest = rest.slice(separator + EVENT_SEPARATOR.length);
    dispatchBlock(block, onEvent);
    separator = rest.indexOf(EVENT_SEPARATOR);
  }
  return rest;
}

/** Parse one complete event block and dispatch it when it carries any field. */
function dispatchBlock(block: string, onEvent: (event: ServerSentEvent) => void): void {
  const event: ServerSentEvent = { data: "" };
  const dataLines: string[] = [];
  let hasField = false;
  for (const rawLine of block.split("\n")) {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (line.length === 0 || line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon < 0 ? line : line.slice(0, colon);
    const rawValue = colon < 0 ? "" : line.slice(colon + 1);
    const value = rawValue.startsWith(" ") ? rawValue.slice(1) : rawValue;
    if (field === "data") {
      dataLines.push(value);
    } else if (field === "event") {
      event.event = value;
    } else if (field === "id") {
      event.id = value;
    } else if (field === "retry") {
      const retry = Number(value);
      if (Number.isFinite(retry)) {
        event.retry = retry;
      }
    } else {
      continue;
    }
    hasField = true;
  }
  event.data = dataLines.join("\n");
  if (hasField) {
    onEvent(event);
  }
}
