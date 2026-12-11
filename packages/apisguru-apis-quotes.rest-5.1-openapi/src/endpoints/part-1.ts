import type { EndpointRow } from "./rows";

/** Quote of the day, Qshow and core quote operations. */
export const PART_1: readonly EndpointRow[] = [
  ["GET", "/qod", "getQod", "category,language,id"],
  ["PATCH", "/qod", "updateQod", "repeat_after,authors,title!,private,language,sfw"],
  ["PUT", "/qod", "createQod", "repeat_after,authors,title!,private,language,sfw"],
  ["GET", "/qod/categories", "listQodCategories", "language,detailed"],
  ["GET", "/qod/languages", "listQodLanguages", ""],
  ["DELETE", "/qshow", "deleteQshow", "id!"],
  ["GET", "/qshow", "getQshow", "id!"],
  ["PATCH", "/qshow", "updateQshow", "id!,title,description,tags"],
  ["PUT", "/qshow", "createQshow", "title!,description,tags"],
  ["GET", "/qshow/list", "listQshows", "start,public"],
  ["GET", "/qshow/quotes", "listQshowQuotes", "id!"],
  ["POST", "/qshow/quotes/add", "addQshowQuote", "id!,quoteid!"],
  ["POST", "/qshow/quotes/remove", "removeQshowQuote", "id!,quoteid!"],
  ["DELETE", "/quote", "deleteQuote", "id!"],
  ["GET", "/quote", "getQuote", "id"],
  ["PATCH", "/quote", "updateQuote", "id!,quote,author,language,tags"],
  ["POST", "/quote", "postQuote", "quote!,author,tags,language"],
  ["PUT", "/quote", "putQuote", "quote!,author,tags,language"],
  ["GET", "/quote/authors/popular", "popularAuthors", "language,detailed,start,limit"],
  ["GET", "/quote/authors/search", "searchAuthors", "query,language,detailed,start,limit"],
  ["GET", "/quote/bookmark/toggle", "toggleBookmark", "quote_id!"],
  ["GET", "/quote/categories/popular", "popularCategories", "start,limit"],
  ["GET", "/quote/categories/search", "searchCategories", "query,start,limit"],
];
