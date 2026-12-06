/**
 * The Other Side of the Story, in editions (Eran, 2026-12-06): themed sets of five
 * stories, each with its own cover, in place of the five levels his friends never
 * noticed. Play starts the next edition; the end screen offers the one after;
 * "All editions" opens the grid. No story is in two editions.
 *
 * The order is the "next" order: themes alternate so two of a kind never follow
 * each other. Content rules (docs/prototypes/other-editions/CONTENT.md): no
 * single-director editions (they give the answers away; Great Directors mixes
 * five), few animated editions, sequels only when they're a story of their own.
 * The season step still deals its three stories from the whole pool (games.ts).
 */
import { isBlocked, type PlayState, type Title } from './brain'

export type CoverKind =
  | '70s' | '80s' | '90s' | 'directors' | 'oscar' | 'anim' | 'heroes' | 'magic' | 'scifi'
  | 'thriller' | 'comedy' | 'love' | 'sitcom' | 'crimetv' | 'series'

export interface Edition { key: string; kind: CoverKind; vol?: number; name: string; ids: string[] }

export const EDITIONS: Edition[] = [
  { key: '80s-1', kind: '80s', name: "The 80s", ids: ['movie:105', 'movie:218', 'movie:1891', 'movie:111', 'movie:562'] },  // Back to the Future · The Terminator · The Empire Strikes Back · Scarface · Die Hard
  { key: 'directors-1', kind: 'directors', name: "Great Directors", ids: ['movie:680', 'movie:694', 'movie:769', 'movie:27205', 'movie:85'] },  // Pulp Fiction · The Shining · GoodFellas · Inception · Raiders of the Lost Ark
  { key: 'sitcoms-1', kind: 'sitcom', name: "Sitcoms", ids: ['tv:1668', 'tv:2316', 'tv:1100', 'tv:1418', 'tv:48891'] },  // Friends · The Office · How I Met Your Mother · The Big Bang Theory · Brooklyn Nine-Nine
  { key: 'heroes-1', kind: 'heroes', name: "Superheroes", ids: ['movie:24428', 'movie:1726', 'movie:557', 'movie:284054', 'movie:118340'] },  // The Avengers · Iron Man · Spider-Man · Black Panther · Guardians of the Galaxy
  { key: 'oscar-1', kind: 'oscar', name: "Award Winners", ids: ['movie:424', 'movie:13', 'movie:597', 'movie:98', 'movie:496243'] },  // Schindler's List · Forrest Gump · Titanic · Gladiator · Parasite
  { key: 'anim-1', kind: 'anim', name: "Animated", ids: ['movie:862', 'movie:808', 'movie:12', 'movie:109445', 'movie:277834'] },  // Toy Story · Shrek · Finding Nemo · Frozen · Moana
  { key: '90s-1', kind: '90s', name: "The 90s", ids: ['movie:278', 'movie:603', 'movie:489', 'movie:101', 'movie:497'] },  // The Shawshank Redemption · The Matrix · Good Will Hunting · Léon: The Professional · The Green Mile
  { key: 'thrillers-1', kind: 'thriller', name: "Thrillers", ids: ['movie:210577', 'movie:419430', 'movie:346364', 'movie:244786', 'movie:245891'] },  // Gone Girl · Get Out · It · Whiplash · John Wick
  { key: 'series-1', kind: 'series', name: "Series", ids: ['tv:1399', 'tv:66732', 'tv:1402', 'tv:93405', 'tv:100088'] },  // Game of Thrones · Stranger Things · The Walking Dead · Squid Game · The Last of Us
  { key: 'magic-1', kind: 'magic', name: "Magic & Fantasy", ids: ['movie:671', 'movie:120', 'movie:22', 'movie:10191', 'movie:411'] },  // Harry Potter and the Philosopher's Stone · The Lord of the Rings: The Fellowship of the Ring · Pirates of the Caribbean: The Curse of the Black Pearl · How to Train Your Dragon · The Chronicles of Narnia: The Lion, the Witch and the Wardrobe
  { key: 'comedy-1', kind: 'comedy', name: "Comedy", ids: ['movie:18785', 'movie:747', 'movie:350', 'movie:546554', 'movie:118'] },  // The Hangover · Shaun of the Dead · The Devil Wears Prada · Knives Out · Charlie and the Chocolate Factory
  { key: 'directors-2', kind: 'directors', vol: 2, name: "Great Directors", ids: ['movie:24', 'movie:807', 'movie:155', 'movie:329', 'movie:11324'] },  // Kill Bill: Vol. 1 · Se7en · The Dark Knight · Jurassic Park · Shutter Island
  { key: '80s-2', kind: '80s', vol: 2, name: "The 80s", ids: ['movie:2108', 'movie:235', 'movie:88', 'movie:207', 'movie:9377'] },  // The Breakfast Club · Stand by Me · Dirty Dancing · Dead Poets Society · Ferris Bueller's Day Off
  { key: 'crime-1', kind: 'crimetv', name: "Crime Series", ids: ['tv:1396', 'tv:71446', 'tv:60574', 'tv:1405', 'tv:2288'] },  // Breaking Bad · Money Heist · Peaky Blinders · Dexter · Prison Break
  { key: 'scifi-1', kind: 'scifi', name: "Sci-fi", ids: ['movie:157336', 'movie:348', 'movie:76341', 'movie:286217', 'movie:70160'] },  // Interstellar · Alien · Mad Max: Fury Road · The Martian · The Hunger Games
  { key: 'love-1', kind: 'love', name: "Love Stories", ids: ['movie:11036', 'movie:8966', 'movie:313369', 'movie:194', 'movie:38'] },  // The Notebook · Twilight · La La Land · Amélie · Eternal Sunshine of the Spotless Mind
  { key: 'oscar-2', kind: 'oscar', vol: 2, name: "Award Winners", ids: ['movie:274', 'movie:197', 'movie:1422', 'movie:6977', 'movie:14'] },  // The Silence of the Lambs · Braveheart · The Departed · No Country for Old Men · American Beauty
  { key: 'heroes-2', kind: 'heroes', vol: 2, name: "Superheroes", ids: ['movie:299536', 'movie:284053', 'movie:293660', 'movie:475557', 'movie:284052'] },  // Avengers: Infinity War · Thor: Ragnarok · Deadpool · Joker · Doctor Strange
  { key: '90s-2', kind: '90s', vol: 2, name: "The 90s", ids: ['movie:37165', 'movie:745', 'movie:607', 'movie:812', 'movie:8587'] },  // The Truman Show · The Sixth Sense · Men in Black · Aladdin · The Lion King
  { key: 'anim-2', kind: 'anim', vol: 2, name: "Animated", ids: ['movie:129', 'movie:14160', 'movie:9806', 'movie:354912', 'movie:150540'] },  // Spirited Away · Up · The Incredibles · Coco · Inside Out
  { key: 'series-2', kind: 'series', vol: 2, name: "Series", ids: ['tv:4607', 'tv:87108', 'tv:19885', 'tv:87739', 'tv:119051'] },  // Lost · Chernobyl · Sherlock · The Queen's Gambit · Wednesday
  { key: 'directors-3', kind: 'directors', vol: 3, name: "Great Directors", ids: ['movie:550', 'movie:77', 'movie:16869', 'movie:857', 'movie:280'] },  // Fight Club · Memento · Inglourious Basterds · Saving Private Ryan · Terminator 2: Judgment Day
  { key: '70s-1', kind: '70s', name: "The 70s", ids: ['movie:238', 'movie:578', 'movie:11', 'movie:510', 'movie:621'] },  // The Godfather · Jaws · Star Wars · One Flew Over the Cuckoo's Nest · Grease
  { key: 'directors-4', kind: 'directors', vol: 4, name: "Great Directors", ids: ['movie:68718', 'movie:1124', 'movie:640', 'movie:120467', 'movie:162'] },  // Django Unchained · The Prestige · Catch Me If You Can · The Grand Budapest Hotel · Edward Scissorhands
]

export const editionName = (e: Edition) => (e.vol ? `${e.name} Vol. ${e.vol}` : e.name)
export const editionByKey = (key: string | undefined) => EDITIONS.find(e => e.key === key)

/** Best score per edition played (key → points out of 25). */
export const editionScores = (S: PlayState) => (S.editions ??= {})

/** An edition the player can be dealt: every story fits their format and none is in a genre they said Never to. */
export function editionFits(S: PlayState, T: Title[], e: Edition): boolean {
  return e.ids.every(id => {
    const t = T.find(x => x.id === id)
    if (!t) return false
    if (S.format === 'movies' && t.type !== 'movie') return false
    if (S.format === 'series' && t.type !== 'tv') return false
    return !isBlocked(S, t)
  })
}

/** The editions this player sees, in order. */
export const editionsFor = (S: PlayState, T: Title[]) => EDITIONS.filter(e => editionFits(S, T, e))

/** The first edition not played yet, or null when they've all been played. */
export function nextEdition(S: PlayState, T: Title[]): Edition | null {
  const done = editionScores(S)
  return editionsFor(S, T).find(e => done[e.key] === undefined) ?? null
}

/** The edition's five stories, in its order. */
export const editionDeck = (T: Title[], e: Edition) => e.ids.map(id => T.find(t => t.id === id)).filter((t): t is Title => !!t)
