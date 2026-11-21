// Prices travel to and from the server as whole hundredths of the currency
// unit (øre/cents) so that adding up ranges never drifts.

export const CURRENCY_SUFFIX = " kr";

export interface BabyListLink {
  id: number;
  item_id: number;
  url: string;
  title: string | null;
  price: number | null;
}

export type ListName = "standard" | "twin";

export interface BabyListItem {
  id: number;
  name: string;
  image: string | null;
  list: ListName;
  // The same item on the other list, if it is there.
  counterpart_id: number | null;
  links: BabyListLink[];
}

export const otherList = (list: ListName): ListName =>
  list === "twin" ? "standard" : "twin";

// "the twin list" / "the standard list", for prompts.
export const listLabel = (list: ListName) =>
  list === "twin" ? "the twin list" : "the standard list";

export const parseListName = (value: string | null): ListName =>
  value === "twin" ? "twin" : "standard";

export const listPath = (list: ListName) =>
  list === "twin" ? "/babylist?list=twin" : "/babylist";

export interface PriceRange {
  min: number;
  max: number;
}

export const priceRange = (links: BabyListLink[]): PriceRange | null => {
  const prices = links
    .map((link) => link.price)
    .filter((price): price is number => price !== null && price !== undefined);

  if (prices.length === 0) {
    return null;
  }

  return { min: Math.min(...prices), max: Math.max(...prices) };
};

// The cheapest total is every item bought at its cheapest option, and the most
// expensive total every item at its most expensive one. Items without any
// priced option cannot be counted and are reported separately.
export const totalRange = (
  items: BabyListItem[]
): { range: PriceRange | null; unpriced: number } => {
  let range: PriceRange | null = null;
  let unpriced = 0;

  for (const item of items) {
    const itemRange = priceRange(item.links);
    if (itemRange === null) {
      unpriced++;
    } else if (range === null) {
      range = { ...itemRange };
    } else {
      range.min += itemRange.min;
      range.max += itemRange.max;
    }
  }

  return { range, unpriced };
};

const wholeFormatter = new Intl.NumberFormat("nb-NO", {
  maximumFractionDigits: 0,
});
const decimalFormatter = new Intl.NumberFormat("nb-NO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// "2 999 kr", but "2 999,50 kr" rather than "2 999,5 kr".
export const formatPrice = (price: number) =>
  (price % 100 === 0 ? wholeFormatter : decimalFormatter).format(price / 100) +
  CURRENCY_SUFFIX;

export const formatRange = (range: PriceRange | null) => {
  if (range === null) {
    return "No prices";
  }
  if (range.min === range.max) {
    return formatPrice(range.min);
  }
  return formatPrice(range.min) + " – " + formatPrice(range.max);
};

// Accepts what people actually type: "1299", "1 299,90", "1299.9", "1.299,90".
// Returns hundredths, null for an empty field, or undefined if it is not a
// price.
export const parsePrice = (input: string): number | null | undefined => {
  let value = input.replace(/\s|kr|nok/gi, "").replace(/ /g, "");
  if (value === "") {
    return null;
  }

  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  const decimalIndex = Math.max(lastComma, lastDot);

  if (decimalIndex >= 0 && value.length - decimalIndex - 1 <= 2) {
    // The last separator is followed by at most two digits: a decimal mark.
    // Every other separator before it groups thousands.
    value =
      value.slice(0, decimalIndex).replace(/[.,]/g, "") +
      "." +
      value.slice(decimalIndex + 1);
  } else {
    value = value.replace(/[.,]/g, "");
  }

  if (!/^\d+(\.\d{0,2})?$/.test(value)) {
    return undefined;
  }

  const hundredths = Math.round(parseFloat(value) * 100);
  // The column is a 32 bit integer.
  if (!Number.isFinite(hundredths) || hundredths > 2_000_000_000) {
    return undefined;
  }
  return hundredths;
};

export const priceToInput = (price: number | null) =>
  price === null ? "" : (price / 100).toString().replace(".", ",");

export const isHttpUrl = (url: string) => /^https?:\/\/\S+$/i.test(url.trim());

// Shown when a link has no title of its own: "www.babyshop.no" for
// "https://www.babyshop.no/strollers/123".
export const linkLabel = (link: BabyListLink) => {
  if (link.title) {
    return link.title;
  }
  try {
    return new URL(link.url).hostname;
  } catch {
    return link.url;
  }
};
