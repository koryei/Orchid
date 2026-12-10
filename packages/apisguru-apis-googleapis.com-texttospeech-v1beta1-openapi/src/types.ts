/**
 * TypeScript types mirroring the schemas of the Google Cloud Text-to-Speech
 * API v1beta1 OpenAPI document.
 */

/** Description of audio data to be synthesized. */
export interface AudioConfig {
  /** The format of the audio byte stream. */
  audioEncoding?:
    | "AUDIO_ENCODING_UNSPECIFIED"
    | "LINEAR16"
    | "MP3"
    | "MP3_64_KBPS"
    | "OGG_OPUS"
    | "MULAW"
    | "ALAW"
    | string;
  /** Identifiers selecting audio effect profiles applied on top of each other. */
  effectsProfileId?: string[];
  /** Speaking pitch in the range [-20.0, 20.0] semitones. */
  pitch?: number;
  /** Synthesis sample rate in hertz. */
  sampleRateHertz?: number;
  /** Speaking rate/speed in the range [0.25, 4.0]. */
  speakingRate?: number;
  /** Volume gain in dB in the range [-96.0, 16.0]. */
  volumeGainDb?: number;
}

/** Description of the custom voice to be synthesized. */
export interface CustomVoiceParams {
  /** The name of the AutoML model that synthesizes the custom voice. */
  model?: string;
  /** The usage of the synthesized audio to be reported. */
  reportedUsage?: "REPORTED_USAGE_UNSPECIFIED" | "REALTIME" | "OFFLINE" | string;
}

/** Metadata for responses returned by `SynthesizeLongAudio`. */
export interface SynthesizeLongAudioMetadata {
  lastUpdateTime?: string;
  /** Progress of the most recent processing update, e.g. 70.0. */
  progressPercentage?: number;
  /** Time when the request was received. */
  startTime?: string;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  /** The standard List next-page token. */
  nextPageToken?: string;
  /** Operations matching the specified filter. */
  operations?: Operation[];
}

/** The message returned by `ListVoices`. */
export interface ListVoicesResponse {
  /** The list of voices. */
  voices?: Voice[];
}

/** A logical error model suitable for REST and RPC APIs. */
export interface Status {
  /** The status code, an enum value of google.rpc.Code. */
  code?: number;
  /** Messages carrying the error details. */
  details?: Record<string, unknown>[];
  /** A developer-facing error message in English. */
  message?: string;
}

/** A long-running operation produced by a network API call. */
export interface Operation {
  /** Whether the operation has finished. */
  done?: boolean;
  /** The error result in case of failure or cancellation. */
  error?: Status;
  /** Service-specific metadata associated with the operation. */
  metadata?: Record<string, unknown>;
  /** The server-assigned name of the operation. */
  name?: string;
  /** The normal, successful response of the operation. */
  response?: Record<string, unknown>;
}

/** Text input to be synthesized; either `text` or `ssml` must be supplied. */
export interface SynthesisInput {
  /** The SSML document to be synthesized. */
  ssml?: string;
  /** The raw text to be synthesized. */
  text?: string;
}

/** Description of which voice to use for a synthesis request. */
export interface VoiceSelectionParams {
  /** The configuration for a custom voice. */
  customVoice?: CustomVoiceParams;
  /** BCP-47 language tag of the voice, e.g. "en-US". */
  languageCode?: string;
  /** The name of the voice. */
  name?: string;
  /** The preferred gender of the voice. */
  ssmlGender?: "SSML_VOICE_GENDER_UNSPECIFIED" | "MALE" | "FEMALE" | "NEUTRAL" | string;
}

/** The top-level message sent for `SynthesizeLongAudio`. */
export interface SynthesizeLongAudioRequest {
  /** The configuration of the synthesized audio. */
  audioConfig?: AudioConfig;
  /** Plain text or SSML input. */
  input?: SynthesisInput;
  /** Cloud Storage URI (`gs://bucket/object`) for the synthesis results. */
  outputGcsUri?: string;
  /** The desired voice of the synthesized audio. */
  voice?: VoiceSelectionParams;
}

/** The top-level message sent for `SynthesizeSpeech`. */
export interface SynthesizeSpeechRequest {
  /** The configuration of the synthesized audio. */
  audioConfig?: AudioConfig;
  /** The timepoint types returned in the response. */
  enableTimePointing?: ("TIMEPOINT_TYPE_UNSPECIFIED" | "SSML_MARK" | string)[];
  /** Plain text or SSML input. */
  input?: SynthesisInput;
  /** The desired voice of the synthesized audio. */
  voice?: VoiceSelectionParams;
}

/** A mapping between a request input position and an output audio time. */
export interface Timepoint {
  /** Timepoint name as received from the client within a mark tag. */
  markName?: string;
  /** Time offset in seconds from the start of the synthesized audio. */
  timeSeconds?: number;
}

/** The message returned by `SynthesizeSpeech`. */
export interface SynthesizeSpeechResponse {
  /** The audio metadata of `audioContent`. */
  audioConfig?: AudioConfig;
  /** The audio bytes, base64 encoded in JSON. */
  audioContent?: string;
  /** Request-input to output-audio time links. */
  timepoints?: Timepoint[];
}

/** Description of a voice supported by the TTS service. */
export interface Voice {
  /** BCP-47 language tags supported by this voice. */
  languageCodes?: string[];
  /** The unique name of this voice. */
  name?: string;
  /** The natural sample rate in hertz for this voice. */
  naturalSampleRateHertz?: number;
  /** The gender of this voice. */
  ssmlGender?: "SSML_VOICE_GENDER_UNSPECIFIED" | "MALE" | "FEMALE" | "NEUTRAL" | string;
}

/** Query parameters supported by every method of the API. */
export interface GoogleStandardQueryParams {
  /** V1 error format, "1" or "2". */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media, e.g. "raw" or "multipart". */
  upload_protocol?: string;
  /** Legacy upload protocol for media, e.g. "media" or "multipart". */
  uploadType?: string;
}
