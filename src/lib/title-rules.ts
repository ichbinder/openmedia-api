import type { Kind } from "./title-meta.js";

export const MIN_YEAR = 1985;
const ANIME_GENRE = "Animation";
const ANIME_LANGUAGE = "ja";
const ANIME_MIN_VOTES: Record<Kind, number> = { movie: 1000, show: 500 };
const ANIME_MIN_RATING = 7.5;

type Rated = {
  kind: Kind;
  year: number | null;
  genres: string[];
  originalLanguage: string;
  voteCount: number;
  voteAverage: number;
};

export const isAnime = (t: Pick<Rated, "genres" | "originalLanguage">) =>
  t.originalLanguage === ANIME_LANGUAGE && t.genres.includes(ANIME_GENRE);

const isHyped = (t: Rated) => t.voteCount >= ANIME_MIN_VOTES[t.kind] && t.voteAverage >= ANIME_MIN_RATING;

export const isWanted = (t: Rated) => t.year != null && t.year >= MIN_YEAR && (!isAnime(t) || isHyped(t));
