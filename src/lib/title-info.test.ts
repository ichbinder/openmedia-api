import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../test/setup.js";

vi.mock("./tmdb.js", () => ({ tmdbGet: vi.fn() }));

import { tmdbGet } from "./tmdb.js";
import { getTitleInfos } from "./title-info.js";

const mockGet = vi.mocked(tmdbGet);
const DAY = 24 * 60 * 60 * 1000;

describe("getTitleInfos", () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it("caches for 30 days and refetches after 31", async () => {
    mockGet.mockResolvedValue({
      title: "Heat",
      release_date: "1995-12-15",
      genres: [{ name: "Krimi" }],
      overview: "x".repeat(300),
      poster_path: "/h.jpg",
    });
    const start = new Date();
    const first = await getTitleInfos([{ kind: "movie", tmdbId: 9001 }], start);
    expect(first.get("movie-9001")).toMatchObject({ name: "Heat", year: 1995, genres: ["Krimi"], posterPath: "/h.jpg" });
    expect(first.get("movie-9001")!.overview).toHaveLength(200);

    await getTitleInfos([{ kind: "movie", tmdbId: 9001 }], new Date(start.getTime() + 29 * DAY));
    expect(mockGet).toHaveBeenCalledTimes(1);

    await getTitleInfos([{ kind: "movie", tmdbId: 9001 }], new Date(start.getTime() + 31 * DAY));
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it("stores original language and TMDB votes", async () => {
    mockGet.mockResolvedValue({
      name: "Frieren",
      first_air_date: "2023-09-29",
      genres: [{ name: "Animation" }],
      original_language: "ja",
      vote_count: 640,
      vote_average: 8.8,
    });
    const result = await getTitleInfos([{ kind: "show", tmdbId: 9003 }]);
    expect(result.get("show-9003")).toMatchObject({ originalLanguage: "ja", voteCount: 640, voteAverage: 8.8 });
  });

  it("refetches cached rows from before language and votes were stored", async () => {
    await prisma.titleInfo.create({
      data: { kind: "movie", tmdbId: 9004, name: "Alt", year: 1940, genres: [], overview: "", fetchedAt: new Date() },
    });
    mockGet.mockResolvedValue({ title: "Alt", release_date: "1940-12-25", genres: [], original_language: "en", vote_count: 300, vote_average: 7 });
    const result = await getTitleInfos([{ kind: "movie", tmdbId: 9004 }]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(result.get("movie-9004")).toMatchObject({ originalLanguage: "en", voteCount: 300 });
  });

  it("keeps the stale row when the refetch fails", async () => {
    await prisma.titleInfo.create({
      data: { kind: "movie", tmdbId: 9005, name: "Heat", year: 1995, genres: [], overview: "", fetchedAt: new Date() },
    });
    mockGet.mockResolvedValue(null);
    const result = await getTitleInfos([{ kind: "movie", tmdbId: 9005 }]);
    expect(result.get("movie-9005")).toMatchObject({ name: "Heat", year: 1995 });
  });

  it("leaves unknown titles out of the map", async () => {
    mockGet.mockResolvedValue(null);
    const result = await getTitleInfos([{ kind: "show", tmdbId: 9002 }]);
    expect(result.size).toBe(0);
    expect(await prisma.titleInfo.count({ where: { tmdbId: 9002 } })).toBe(0);
  });
});
