/**
 * Incremental `text/event-stream` decoding for Mercure subscriptions.
 *
 * A subscription response arrives as raw bytes split at arbitrary boundaries, so
 * the decoder keeps a text buffer, decodes every chunk as a stream, and hands
 * complete events to the parser in `./sse.js`.
 */
import { parseEventStream, type ServerSentEvent } from "./sse.js";

/** Decodes byte chunks into server-sent events across chunk boundaries. */
export class EventStreamDecoder {
  private readonly decoder = new TextDecoder();
  private readonly onEvent: (event: ServerSentEvent) => void;
  private pending = "";

  constructor(onEvent: (event: ServerSentEvent) => void) {
    this.onEvent = onEvent;
  }

  /** Feed one raw chunk of the stream. */
  push(chunk: Uint8Array): void {
    this.pending = parseEventStream(this.pending + this.decoder.decode(chunk, { stream: true }), this.onEvent);
  }

  /** Flush the trailing decoder state and any unterminated event. */
  flush(): void {
    this.pending = parseEventStream(this.pending + this.decoder.decode(), this.onEvent);
    if (this.pending.trim().length > 0) {
      parseEventStream(`${this.pending}\n\n`, this.onEvent);
      this.pending = "";
    }
  }
}
