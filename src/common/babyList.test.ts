import {
  BabyListItem,
  formatRange,
  isHttpUrl,
  parsePrice,
  priceRange,
  totalRange,
} from "./babyList";

const link = (id: number, price: number | null) => ({
  id,
  item_id: 1,
  url: "https://example.com/" + id,
  title: null,
  price,
});

const item = (id: number, prices: (number | null)[]): BabyListItem => ({
  id,
  name: "Item " + id,
  image: null,
  list: "standard",
  counterpart_id: null,
  links: prices.map((p, i) => link(i, p)),
});

describe("parsePrice", () => {
  it.each([
    ["1299", 129900],
    ["1299,90", 129990],
    ["1299.9", 129990],
    ["1 299,90", 129990],
    ["1.299,90", 129990],
    ["1,299.90", 129990],
    ["1.299", 129900],
    ["0", 0],
    ["499 kr", 49900],
  ])("%s -> %i", (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });

  it("treats an empty field as no price", () => {
    expect(parsePrice("  ")).toBeNull();
  });

  it.each(["abc", "-5", "12,3,4x", "99999999999"])("rejects %s", (input) => {
    expect(parsePrice(input)).toBeUndefined();
  });
});

describe("ranges", () => {
  it("ignores links without a price", () => {
    expect(priceRange(item(1, [5000, null, 2000]).links)).toEqual({
      min: 2000,
      max: 5000,
    });
    expect(priceRange(item(1, [null]).links)).toBeNull();
  });

  it("adds the cheapest and the most expensive option of every item", () => {
    const { range, unpriced } = totalRange([
      item(1, [300000, 800000]),
      item(2, [50000]),
      item(3, [null]),
      item(4, []),
    ]);
    expect(range).toEqual({ min: 350000, max: 850000 });
    expect(unpriced).toBe(2);
  });

  it("formats single prices and ranges", () => {
    expect(formatRange(null)).toBe("No prices");
    expect(formatRange({ min: 49900, max: 49900 })).toMatch(/^499 kr$/);
    expect(formatRange({ min: 129990, max: 350000 })).toMatch(
      /^1\s299,90 kr – 3\s500 kr$/
    );
  });
});

describe("isHttpUrl", () => {
  it("only accepts http(s) links", () => {
    expect(isHttpUrl("https://www.babyshop.no/x")).toBe(true);
    // eslint-disable-next-line no-script-url
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("www.babyshop.no")).toBe(false);
  });
});
