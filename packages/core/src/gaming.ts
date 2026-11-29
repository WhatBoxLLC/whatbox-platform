// Player2Dating: profile fields for gamers. Platforms and genres are fixed lists, so they can be filters and can't
// carry a gamer tag. Favorite games is short free text, and a save is refused if it holds a tag or handle
// (see findContactInfo in rules.ts), so gamer tags can't be used to get around messaging and the paywall.
import type { ProfileFieldDef } from './types';

export const GAMING_PLATFORMS = ['PC', 'PlayStation', 'Xbox', 'Nintendo Switch', 'Mobile', 'VR', 'Retro and handheld', 'Board and tabletop games'];

export const GAME_GENRES = [
  'Action and adventure', 'RPGs', 'Shooters', 'Battle royale', 'MMOs', 'MOBAs', 'Strategy', 'Simulation and building',
  'Cozy and farming', 'Puzzle', 'Platformers', 'Fighting', 'Racing', 'Sports', 'Survival and horror', 'Indie',
  'Rhythm and music', 'Party games', 'Tabletop RPGs',
];

export function gamingFields(start: number): ProfileFieldDef[] {
  return [
    { key: 'gaming_platforms', label: 'Where I play', type: 'multiselect', options: GAMING_PLATFORMS, required: true, filterable: true, showOnProfile: true, section: 'interests', order: start },
    { key: 'game_genres', label: 'Favorite genres', type: 'multiselect', options: GAME_GENRES, filterable: true, showOnProfile: true, section: 'interests', order: start + 1 },
    { key: 'favorite_games', label: 'Favorite games', type: 'text', maxLength: 160, showOnProfile: true, section: 'interests', order: start + 2 },
    { key: 'play_style', label: 'How I play', type: 'select', options: ['Casual, now and then', 'A few nights a week', 'Most nights', 'Competitive', 'I stream or make videos'], filterable: true, showOnProfile: true, section: 'details', order: start + 3 },
    { key: 'partner_gaming', label: 'My player 2', type: 'select', options: ['Plays with me', 'Plays different games, that is fine', 'Does not have to game at all'], filterable: true, showOnProfile: true, section: 'details', order: start + 4 },
  ];
}

/** Demo favorite games for the preview (made-up titles, so no real game names appear in demo data). */
export const DEMO_GAMES = [
  'Starfall Tactics, Moonpetal Farm', 'Dungeon Delvers 3, any co-op shooter', 'Kart racers and party games',
  'Long RPGs with good stories', 'Puzzle Tower, Pixelvale Quest', 'Fighting games, retro platformers',
];
