/** Image payloads accepted by the stream overloads. */
export type ImageStream = Uint8Array | ArrayBuffer | Blob;

function isBlob(value: ImageStream): value is Blob {
  return typeof Blob !== "undefined" && value instanceof Blob;
}

/** Normalise an image payload into a fetch-compatible request body. */
export function toBodyInit(image: ImageStream): BodyInit {
  if (isBlob(image)) return image;
  const source = image instanceof Uint8Array ? image : new Uint8Array(image);
  const copy = new Uint8Array(new ArrayBuffer(source.byteLength));
  copy.set(source);
  return new Blob([copy]);
}
