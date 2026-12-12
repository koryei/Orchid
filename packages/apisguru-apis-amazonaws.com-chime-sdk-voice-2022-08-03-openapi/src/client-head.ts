/** UTF-8 encoding helpers shared by the SDK client. */

const ENCODER = new TextEncoder();

/** Byte length of a UTF-8 string, counted with the web-standard encoder. */
export function utf8Length(text: string): number {
  return ENCODER.encode(text).length;
}
