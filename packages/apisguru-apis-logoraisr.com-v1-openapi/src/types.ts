/**
 * TypeScript types mirrored from the logoraisr.com OpenAPI 3.0 document
 * (`specs/valid/apisguru-apis-logoraisr.com-v1-openapi.json`).
 */

/** A single RGB color bucket of a processed logo. */
export interface Color {
  /** RGB blue value. */
  blue?: number;
  /** RGB green value. */
  green?: number;
  /** Hex label of this color. */
  hex?: string;
  /** Number of pixels holding this color. */
  number_of_pixel?: number;
  /** Percentage of pixels holding this color, as a decimal string. */
  percentage?: string;
  /** RGB red value. */
  red?: number;
}

/** Response of `POST /uploads/`. */
export interface FileResponse {
  /** Identifier to reference the uploaded file in later calls. */
  file_id?: string;
}

/** Response of `GET /previews/{file_id}/`. */
export interface PreviewResponse {
  /** URL from which the preview image can be downloaded. */
  preview_img_url?: string;
}

/** Image processing instructions applied to an uploaded file. */
export interface Process {
  /** Crop mechanism: `WxH`, `x1,y1,x2,y2` or `faces`. */
  crop?: string;
  /** Flip the image around the horizontal axis. */
  flip?: boolean;
  /** Mirror the image around the vertical axis. */
  mirror?: boolean;
  /** Algorithm to apply, e.g. `logo-to-vector` or `logo-super-resolution`. */
  processing_algorithm: string;
  /** Target size, e.g. `200x300`. */
  resize?: string;
  /** Rotation in degrees around the center. */
  rotate?: number;
}

/** A stored project. */
export interface Project {
  /** Creation timestamp (RFC 3339). */
  created?: string;
  /** File the process was applied to. */
  file_id?: string;
  /** Numeric project id. */
  id?: number;
  /** PayPal payment id. */
  paypal_payment_id?: string;
  /** Process applied to the file. */
  process?: Process;
  /** Process identifier, e.g. `color-classification`. */
  process_id: string;
  /** Human readable project number. */
  project_number?: number;
  /** Project title. */
  project_title?: string;
  /** Result file produced by the process. */
  result_file_id?: string;
}

/** Request body of `POST /projects/`. */
export interface ProjectRequest {
  /** File to process. */
  file_id: string;
  /** Optional processing instructions. */
  process?: Process;
  /** Title the project is saved under. */
  project_title: string;
}

/** Response of `POST /projects/`. */
export interface ProjectResponse {
  /** Numeric id of the created project. */
  project_id?: number;
  /** Number of the created project. */
  project_number?: number;
  /** Result file id, used to build the result URL. */
  result_file_id?: string;
}

/** Color analysis result of a processed image. */
export interface Result {
  /** Detected colors. */
  colors?: Color[];
  /** Image height in pixels. */
  height?: number;
  /** Total number of pixels in the image. */
  number_of_pixel_in_image?: number;
  /** Image width in pixels. */
  width?: number;
}

/** A stored report. */
export interface Report {
  /** Creation timestamp (RFC 3339). */
  created?: string;
  /** File the report was applied to. */
  file_id: string;
  /** Process id that was applied. */
  process_id: number;
  /** Embedded result. */
  result?: Result;
  /** Number of the created report. */
  report_number: number;
  /** Id of the created result. */
  result_id: number;
}

/** Request body of `POST /reports/`. */
export interface ReportRequest {
  /** File to analyse. */
  file_id: string;
  /** Process to apply, e.g. `color-classification`. */
  process: string;
}

/** Response of `POST /reports/`. */
export interface ReportResponse {
  /** Creation timestamp (RFC 3339). */
  created?: string;
  /** File the process was applied to. */
  file_id?: string;
  /** Algorithm that was applied. */
  processing_algorithm?: string;
  /** Number of the created report. */
  report_number?: number;
  /** Embedded result. */
  result?: Result;
}

/** Response of `GET /results/{result_file_id}/`. */
export interface ResultResponse {
  /** URL from which the result file can be downloaded. */
  result_file_url?: string;
}

/** Payload accepted by `POST /uploads/`. */
export interface UploadInput {
  /** Binary or textual file content. */
  file: Blob | string;
  /** Filename sent with the multipart part. */
  filename?: string;
}

/** Query parameters honoured by the list endpoints. */
export type QueryParams = Record<string, string | number | boolean | undefined>;
