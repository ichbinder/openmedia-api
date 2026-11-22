import { describe, it, expect } from "vitest";
import { isWanted, MIN_YEAR } from "./title-rules.js";

const title = (over: Partial<Parameters<typeof isWanted>[0]> = {}) => ({
  kind: "movie" as const,
  year: 2010,
  genres: ["Drama"],
  originalLanguage: "en",
  voteCount: 100,
  voteAverage: 6,
  ...over,
});

describe("isWanted", () => {
  it("lässt nichts vor 1985 durch, 1985 schon", () => {
    expect(MIN_YEAR).toBe(1985);
    expect(isWanted(title({ year: 1984 }))).toBe(false);
    expect(isWanted(title({ year: 1940 }))).toBe(false);
    expect(isWanted(title({ year: 1985 }))).toBe(true);
    expect(isWanted(title({ year: 2026 }))).toBe(true);
  });

  it("verwirft Titel ohne Jahr", () => {
    expect(isWanted(title({ year: null }))).toBe(false);
  });

  it("verwirft unbekannte Anime", () => {
    expect(isWanted(title({ genres: ["Animation", "Action"], originalLanguage: "ja", voteCount: 120, voteAverage: 8 }))).toBe(false);
    expect(isWanted(title({ kind: "show", genres: ["Animation"], originalLanguage: "ja", voteCount: 400, voteAverage: 8.5 }))).toBe(false);
    expect(isWanted(title({ genres: ["Animation"], originalLanguage: "ja", voteCount: 5000, voteAverage: 6.9 }))).toBe(false);
  });

  it("lässt sehr bekannte, beliebte Anime durch", () => {
    expect(isWanted(title({ genres: ["Animation"], originalLanguage: "ja", voteCount: 11000, voteAverage: 8.5 }))).toBe(true);
    expect(isWanted(title({ kind: "show", genres: ["Animation"], originalLanguage: "ja", voteCount: 600, voteAverage: 8.7 }))).toBe(true);
  });

  it("behandelt westliche Animation und japanische Realfilme normal", () => {
    expect(isWanted(title({ genres: ["Animation"], originalLanguage: "en", voteCount: 10 }))).toBe(true);
    expect(isWanted(title({ genres: ["Drama"], originalLanguage: "ja", voteCount: 10 }))).toBe(true);
  });
});
