/**
 * Compact route table of the Azure Content Moderator API: one string per
 * OpenAPI operation, `<METHOD> <path>`.
 */

const ROOT = "/contentmoderator/";
const LISTS = `${ROOT}lists/v1.0`;
const MODERATE = `${ROOT}moderate/v1.0/Process`;
const TEAMS = `${ROOT}review/v1.0/teams`;
const TEAM = `${TEAMS}/{teamName}`;

const IMG_LISTS = `${LISTS}/imagelists`;
const IMG_LIST = `${IMG_LISTS}/{listId}`;
const IMAGES = `${IMG_LIST}/images`;
const IMAGE = `${IMAGES}/{ImageId}`;
const TERM_LISTS = `${LISTS}/termlists`;
const TERM_LIST = `${TERM_LISTS}/{listId}`;
const TERMS = `${TERM_LIST}/terms`;
const TERM = `${TERMS}/{term}`;
const EVALUATE = `${MODERATE}Image/Evaluate`;
const FIND_FACES = `${MODERATE}Image/FindFaces`;
const MATCH = `${MODERATE}Image/Match`;
const OCR_PATH = `${MODERATE}Image/OCR`;
const DETECT_LANGUAGE = `${MODERATE}Text/DetectLanguage`;
const SCREEN = `${MODERATE}Text/Screen/`;
const JOBS = `${TEAM}/jobs`;
const JOB = `${JOBS}/{JobId}`;
const REVIEWS = `${TEAM}/reviews`;
const REVIEW = `${REVIEWS}/{reviewId}`;
const FRAMES = `${REVIEW}/frames`;
const PUBLISH = `${REVIEW}/publish`;
const TRANSCRIPT = `${REVIEW}/transcript`;
const TRANSCRIPT_RESULT = `${REVIEW}/transcriptmoderationresult`;

/** Media endpoints repeated once per overload (raw, stream, url). */
const IMAGE_OVERLOADS = [EVALUATE, FIND_FACES, MATCH, OCR_PATH];

/** Every operation of the OpenAPI document, as `<METHOD> <path>` rows. */
export const ROUTES: readonly string[] = [
  `GET ${IMG_LISTS}`,
  `POST ${IMG_LISTS}`,
  `DELETE ${IMG_LIST}`,
  `GET ${IMG_LIST}`,
  `PUT ${IMG_LIST}`,
  `POST ${IMG_LIST}/RefreshIndex`,
  `DELETE ${IMAGES}`,
  `GET ${IMAGES}`,
  `POST ${IMAGES}`,
  `DELETE ${IMAGE}`,
  `POST ${IMAGES}?overload=stream`,
  `POST ${IMAGES}?overload=url`,
  `GET ${TERM_LISTS}`,
  `POST ${TERM_LISTS}`,
  `DELETE ${TERM_LIST}`,
  `GET ${TERM_LIST}`,
  `PUT ${TERM_LIST}`,
  `POST ${TERM_LIST}/RefreshIndex`,
  `DELETE ${TERMS}`,
  `GET ${TERMS}`,
  `DELETE ${TERM}`,
  `POST ${TERM}`,
  ...IMAGE_OVERLOADS.flatMap((path) => [`POST ${path}`, `POST ${path}?overload=stream`, `POST ${path}?overload=url`]),
  `POST ${DETECT_LANGUAGE}`,
  `POST ${SCREEN}`,
  `POST ${JOBS}`,
  `GET ${JOB}`,
  `POST ${REVIEWS}`,
  `GET ${REVIEW}`,
  `GET ${FRAMES}`,
  `POST ${FRAMES}`,
  `POST ${PUBLISH}`,
  `PUT ${TRANSCRIPT}`,
  `PUT ${TRANSCRIPT_RESULT}`,
  `POST ${FRAMES}?overload=stream`,
  `POST ${FRAMES}?overload=url`,
  `POST ${REVIEWS}?overload=video`,
];

/** Absolute paths used by the MCP tool catalogue. */
export const PATHS = {
  imageLists: IMG_LISTS,
  imageList: IMG_LIST,
  images: IMAGES,
  image: IMAGE,
  termLists: TERM_LISTS,
  termList: TERM_LIST,
  terms: TERMS,
  term: TERM,
  evaluate: EVALUATE,
  findFaces: FIND_FACES,
  match: MATCH,
  ocr: OCR_PATH,
  detectLanguage: DETECT_LANGUAGE,
  screen: SCREEN,
  jobs: JOBS,
  job: JOB,
  reviews: REVIEWS,
  review: REVIEW,
  frames: FRAMES,
  publish: PUBLISH,
  transcript: TRANSCRIPT,
  transcriptResult: TRANSCRIPT_RESULT,
} as const;
