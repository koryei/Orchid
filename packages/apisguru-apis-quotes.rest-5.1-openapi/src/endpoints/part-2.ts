import type { EndpointRow } from "./rows";

/** Quote image, background image and font management operations. */
export const PART_2: readonly EndpointRow[] = [
  ["DELETE", "/quote/image", "deleteQuoteImage", "id!"],
  ["GET", "/quote/image", "getQuoteImage", "id!,binary"],
  [
    "PUT",
    "/quote/image",
    "createQuoteImage",
    "quote_id!,bgimage_id,bg_color,font_id,text_color,text_size,halign,valign,width,height,branding,include_transparent_layer",
  ],
  ["DELETE", "/quote/image/background", "deleteBackground", "id!"],
  ["POST", "/quote/image/background", "addBackground", "image,tags"],
  ["GET", "/quote/image/background/list", "listBackgrounds", "start"],
  ["GET", "/quote/image/background/search", "searchBackgrounds", "query"],
  ["POST", "/quote/image/background/tags/add", "addBackgroundTag", "id!,tags!"],
  ["POST", "/quote/image/background/tags/remove", "removeBackgroundTag", "id!,tags!"],
  ["DELETE", "/quote/image/font", "deleteFont", "id!"],
  ["POST", "/quote/image/font", "addFont", "font,tags"],
  ["GET", "/quote/image/font/list", "listFonts", "start"],
  ["GET", "/quote/image/font/search", "searchFonts", "query"],
  ["POST", "/quote/image/font/tags/add", "addFontTag", "id!,tags!"],
  ["POST", "/quote/image/font/tags/remove", "removeFontTag", "id!,tags!"],
  ["GET", "/quote/image/search", "searchImages", "category,author,private"],
  ["GET", "/quote/like/toggle", "toggleLike", "quote_id!"],
  ["GET", "/quote/list", "listQuotes", "start,limit"],
  ["GET", "/quote/random", "randomQuote", "language,limit"],
  [
    "GET",
    "/quote/search",
    "searchQuotes",
    "category,author,minlength,maxlength,query,private,language,limit,sfw",
  ],
  ["POST", "/quote/tags/add", "addQuoteTag", "id!,tags!"],
  ["POST", "/quote/tags/remove", "removeQuoteTag", "id!,tags!"],
];
