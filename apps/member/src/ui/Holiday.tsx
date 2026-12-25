// The holiday look on Discover: a greeting card, and for a few seconds something falling down the page (snow
// with Santa's sleigh at Christmas, hearts on Valentine's Day...). Everything is drawn here, no image files.
// The falling pieces never take a tap, so members can swipe and like right through them.
import type { Holiday, HolidayCode } from '@whatbox/core';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useHoliday } from '../lib/holiday';
import { Icon, Txt } from './kit';

const NATIVE = Platform.OS !== 'web';
const SHOW_MS = 16_000;

interface Look { bg: string; ink: string; lights: string[]; fall: string[]; pieces: number; /** A larger greeting with the flag. */ big?: boolean }
const LOOKS: Record<HolidayCode, Look> = {
  christmas: { bg: '#8E1F2B', ink: '#FFFFFF', lights: ['#FFD25E', '#7ED0A0', '#FFFFFF', '#8EC5F2'], fall: ['#FFFFFF'], pieces: 46 },
  new_year: { bg: '#1F2A4D', ink: '#FFFFFF', lights: ['#FFD25E', '#FFFFFF', '#F2A0C0'], fall: ['#E0B13C', '#D9527E', '#4C8FD6', '#46A57A'], pieces: 46 },
  valentines: { bg: '#A32A4C', ink: '#FFFFFF', lights: ['#FFC2D3', '#FFFFFF', '#FF8FAE'], fall: ['#D9365F', '#F07C9C', '#B3204A'], pieces: 28 },
  st_patricks: { bg: '#1E6B40', ink: '#FFFFFF', lights: ['#FFD25E', '#BFE8CC', '#FFFFFF'], fall: ['#2F8F5B', '#E8B62C', '#1E6B40', '#5DB483'], pieces: 44 },
  july_4: { bg: '#22396E', ink: '#FFFFFF', lights: ['#FF7B7B', '#FFFFFF', '#8EC5F2'], fall: ['#C62F3A', '#2D55A8', '#7FA7E0'], pieces: 26, big: true },
  easter: { bg: '#5B3A78', ink: '#FFFFFF', lights: ['#FFD9EC', '#CDEFD9', '#FFF0B3', '#CFE3FF'], fall: ['#F29BC1', '#7CC7A0', '#F2C14E', '#7FA9E6'], pieces: 28 },
  memorial_day: { bg: '#1B2A4A', ink: '#FFFFFF', lights: [], fall: ['#C62F3A', '#A81E2A'], pieces: 14, big: true },
  veterans_day: { bg: '#1B2A4A', ink: '#FFFFFF', lights: [], fall: ['#C62F3A', '#2D55A8', '#D9A62E'], pieces: 22, big: true },
  halloween: { bg: '#3A2450', ink: '#FFFFFF', lights: ['#FF9A3D', '#C9A2EE', '#FFD25E'], fall: ['#3A2450', '#5A3B78', '#D9721E'], pieces: 24 },
  thanksgiving: { bg: '#7A3E17', ink: '#FFFFFF', lights: ['#FFD25E', '#F2A65A', '#FFFFFF'], fall: ['#C4601D', '#D99A2B', '#8C3B1B'], pieces: 28 },
  thanksgiving_ca: { bg: '#7A3E17', ink: '#FFFFFF', lights: ['#FFD25E', '#F2A65A', '#FFFFFF'], fall: ['#C4601D', '#D99A2B', '#8C3B1B'], pieces: 28 },
  hogmanay: { bg: '#17407E', ink: '#FFFFFF', lights: ['#FFD25E', '#FFFFFF', '#8EC5F2'], fall: ['#2F6DB5', '#E0B13C', '#C0392B', '#2E7D53'], pieces: 46 },
  burns_night: { bg: '#4B2E66', ink: '#FFFFFF', lights: ['#D9B8F0', '#A8D8B0', '#FFFFFF'], fall: ['#8E56B5', '#A971CC', '#74429A'], pieces: 26 },
  pancake_day: { bg: '#8A4F17', ink: '#FFFFFF', lights: ['#FFE08A', '#FFFFFF', '#F2B45A'], fall: ['#E0A552', '#E9C22F', '#D4913B'], pieces: 24 },
  fete_musique: { bg: '#2B2F6B', ink: '#FFFFFF', lights: ['#FFD25E', '#F2A0C0', '#8EE0D0'], fall: ['#D9527E', '#4C6FD6', '#E0A32E', '#2F9C88'], pieces: 34 },
  bastille_day: { bg: '#1F3A7A', ink: '#FFFFFF', lights: ['#8EC5F2', '#FFFFFF', '#FF8B8B'], fall: ['#2D55A8', '#FFFFFF', '#D8343F'], pieces: 34 },
  la_tomatina: { bg: '#A3271C', ink: '#FFFFFF', lights: ['#FFC94D', '#FFFFFF', '#B8E08A'], fall: ['#D93A2B', '#E5533D', '#C22C20'], pieces: 32 },
  oktoberfest: { bg: '#1F5FA8', ink: '#FFFFFF', lights: ['#FFFFFF', '#FFD25E', '#BFE0FF'], fall: ['#9A5A24', '#4C93DB', '#B06E30'], pieces: 28 },
  bonfire_night: { bg: '#2A2140', ink: '#FFFFFF', lights: ['#FFB347', '#FF7B5A', '#FFE08A'], fall: ['#F08A24', '#E5533D', '#E9B52F'], pieces: 26 },
  canada_day: { bg: '#B3202C', ink: '#FFFFFF', lights: ['#FFFFFF', '#FFC9CD'], fall: ['#C62F3A', '#E0606A', '#9E1B26'], pieces: 28 },
};

// ---------- Drawings ----------

const STAR = 'm12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6Z';
const LEAF = 'M12 1.5 14.2 6l3.3-1.5-.8 4.7 4.8.3-3.3 3.7 2.3 2.8-5.7.7.5 2.3-2.7-.9V23h-1.2v-4.9L8.7 19l.5-2.3-5.7-.7 2.3-2.8L2.5 9.5l4.8-.3-.8-4.7L9.8 6Z';
const SHAPES: Partial<Record<HolidayCode, string>> = { // 24 x 24
  valentines: 'M12 21 3.6 12.6A5.3 5.3 0 0 1 12 6.2a5.3 5.3 0 0 1 8.4 6.4Z',
  july_4: STAR, veterans_day: STAR,
  halloween: 'M12 9.5c.8-1.6 1-2.6 1-3.8l1.3 1.1 1.3-1.1c0 1.7.4 2.6 1.5 2.6 1.6 0 3-.9 5.4-.7-1.8 1.5-2 3.8-2.1 5.6-1.6-1.2-3-.9-3.9.6-1.5-.9-3.2.2-4.5 3.3-1.3-3.1-3-4.2-4.5-3.3-.9-1.5-2.3-1.8-3.9-.6-.1-1.8-.3-4.1-2.1-5.6 2.4-.2 3.8.7 5.4.7 1.1 0 1.5-.9 1.5-2.6l1.3 1.1L11 5.7c0 1.2.2 2.2 1 3.8Z',
  thanksgiving: LEAF, thanksgiving_ca: LEAF, canada_day: LEAF,
};

function Piece({ code, color, size }: { code: HolidayCode; color: string; size: number }) {
  // A white flake with a soft blue edge, so snow shows on light pages as well as on photos.
  if (code === 'christmas') return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF', borderWidth: Math.max(1, size / 9), borderColor: '#BCD3E6' }} />;
  if (code === 'bastille_day') return <View style={{ width: size * 0.5, height: size, borderRadius: 2, backgroundColor: color, borderWidth: color === '#FFFFFF' ? 1 : 0, borderColor: '#B9C6DA' }} />;
  if (code === 'new_year' || code === 'hogmanay') return <View style={{ width: size * 0.5, height: size, borderRadius: 2, backgroundColor: color }} />;
  if (code === 'st_patricks' && color === '#E8B62C') { // a gold coin among the shamrocks
    return (
      <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="11" fill="#C98F14" /><Circle cx="12" cy="12" r="9" fill={color} /><Path d={STAR} fill="#FFF0B3" transform="translate(6 6) scale(0.5)" />
      </Svg>
    );
  }
  if (code === 'st_patricks') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx="12" cy="6.8" r="4.6" fill={color} /><Circle cx="7" cy="13" r="4.6" fill={color} /><Circle cx="17" cy="13" r="4.6" fill={color} />
        <Path d="M12 11c0 5-.5 8-3 11" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
      </Svg>
    );
  }
  if (code === 'easter') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 1.5c4.5 0 8 7 8 12.5a8 8 0 0 1-16 0C4 8.5 7.5 1.5 12 1.5Z" fill={color} />
        <Path d="M4.6 11l2.5 2 2.5-2 2.4 2 2.5-2 2.5 2 2.4-2M5.5 17.5h13" stroke="#FFFFFF" strokeWidth={1.6} fill="none" />
      </Svg>
    );
  }
  if (code === 'burns_night') { // a thistle
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 18v5" stroke="#4E8B57" strokeWidth={2.2} strokeLinecap="round" /><Path d="M5 2l3.2 3L10 1l2 3.6L14 1l1.8 4L19 2l-2 9H7Z" fill={color} />
        <Path d="M12 9c4 0 6.2 2.4 6.2 5.2S15.5 19.5 12 19.5s-6.2-2.5-6.2-5.3S8 9 12 9Z" fill="#4E8B57" /><Path d="M8 11.5l8 5M16 11.5l-8 5" stroke="#8CC79A" strokeWidth={1.2} />
      </Svg>
    );
  }
  if (code === 'pancake_day' && color === '#E9C22F') { // a slice of lemon
    return (
      <Svg width={size * 0.85} height={size * 0.85} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="11" fill={color} /><Circle cx="12" cy="12" r="8.8" fill="#FFF6C9" /><Path d="M12 4v16M5 8l14 8M19 8L5 16" stroke={color} strokeWidth={1.8} />
      </Svg>
    );
  }
  if (code === 'pancake_day') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Ellipse cx="12" cy="13" rx="11" ry="8.5" fill="#A8641F" /><Ellipse cx="12" cy="11.8" rx="11" ry="8.3" fill={color} /><Path d="M9 8l5-1 1.5 4-5 1.2Z" fill="#FFF0A8" />
      </Svg>
    );
  }
  if (code === 'fete_musique') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M8.5 18V5l11-2.5v13" stroke={color} strokeWidth={2.4} fill="none" strokeLinejoin="round" /><Path d="M8.5 8.5l11-2.5" stroke={color} strokeWidth={2.4} />
        <Ellipse cx="5.7" cy="18.5" rx="4" ry="3.2" fill={color} /><Ellipse cx="16.7" cy="16" rx="4" ry="3.2" fill={color} />
      </Svg>
    );
  }
  if (code === 'la_tomatina') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 5.5c6-2 10.5 1.5 10.5 7.2S18 22.5 12 22.5 1.5 18.4 1.5 12.7 6 3.5 12 5.5Z" fill={color} /><Ellipse cx="7" cy="11" rx="2" ry="3" fill="#FFFFFF" opacity={0.35} />
        <Path d="M12 1.5l1.2 3.2 4.3-.9-2.8 3 2 2.8L12 8.2 7.3 9.6l2-2.8-2.8-3 4.3.9Z" fill="#4E9A46" />
      </Svg>
    );
  }
  if (code === 'oktoberfest' && color === '#4C93DB') { // the blue and white diamonds of Bavaria
    return <Svg width={size * 0.7} height={size} viewBox="0 0 17 24"><Path d="M8.5 1 16 12 8.5 23 1 12Z" fill={color} stroke="#FFFFFF" strokeWidth={1.5} /></Svg>;
  }
  if (code === 'oktoberfest') return <Pretzel size={size * 1.2} color={color} />;
  if (code === 'bonfire_night') { // a spark
    return (
      <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 24 24">
        <Path d="M12 0c.8 7 4.5 11 12 12-7.5 1-11.2 5-12 12-.8-7-4.5-11-12-12 7.5-1 11.2-5 12-12Z" fill={color} />
      </Svg>
    );
  }
  // A red poppy, the American sign of remembrance.
  if (code === 'memorial_day') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx="12" cy="7" r="5.5" fill={color} /><Circle cx="12" cy="17" r="5.5" fill={color} /><Circle cx="7" cy="12" r="5.5" fill={color} /><Circle cx="17" cy="12" r="5.5" fill={color} />
        <Circle cx="12" cy="12" r="3" fill="#20140C" />
      </Svg>
    );
  }
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={SHAPES[code]!} fill={color} /></Svg>;
}

function Pretzel({ size, color }: { size: number; color: string }) {
  const d = 'M16 27C7 23 2 17 4 10.5 6 4 13 4.5 16 11c3-6.5 10-7 12-.5 2 6.5-3 12.5-12 16.5M8 26c0-8 16-8 16-15M24 26c0-8-16-8-16-15';
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d={d} stroke={color} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {[[5, 11], [27, 11], [11, 7], [21, 7], [16, 18], [9, 21], [23, 21]].map(([x, y]) => <Circle key={`${x} ${y}`} cx={x} cy={y} r="1" fill="#FFF8E8" />)}
    </Svg>
  );
}

/** Two steins of beer, clinking. */
function Steins({ height }: { height: number }) {
  const stein = (
    <G>
      <Path d="M52 34h10c10 0 13 8 12 18-1 11-6 17-14 17h-8" stroke="#C9DCE4" strokeWidth={7} fill="none" />
      <Path d="M6 24h48v62c0 4-3 6-6 6H12c-3 0-6-2-6-6Z" fill="#E3A025" /><Path d="M17 38v42M30 38v42M43 38v42" stroke="#F6CF72" strokeWidth={6} strokeLinecap="round" />
      <Path d="M4 30c-6-8 0-16 7-15 2-9 13-11 18-5 6-6 16-3 17 4 9 0 13 9 9 16-2 6-8 5-9 1-2 9-9 9-10 1-6 5-13 4-16-1-4 5-14 5-16-1Z" fill="#FFFFFF" stroke="#E6DCC4" strokeWidth={1.5} />
    </G>
  );
  return (
    <Svg width={height * 1.6} height={height} viewBox="0 0 192 120">
      <G transform="translate(96 0) scale(-1 1) translate(4 18) rotate(-10 30 50)">{stein}</G><G transform="translate(96 0) translate(4 18) rotate(-10 30 50)">{stein}</G>
      <Path d="M96 14V2M84 16l-6-9M108 16l6-9" stroke="#E0B13C" strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

function Bonfire({ height }: { height: number }) {
  return (
    <Svg width={height} height={height} viewBox="0 0 120 120">
      <Path d="M60 4c4 18 30 28 30 60 0 24-13 38-30 38S30 88 30 66c0-14 8-20 11-32 6 5 8 9 9 15C58 38 62 22 60 4Z" fill="#E5533D" />
      <Path d="M61 32c3 14 19 22 19 42 0 17-9 26-20 26s-20-9-20-24c0-10 6-14 8-23 4 4 6 7 6 11 6-8 8-18 7-32Z" fill="#F29A2E" />
      <Path d="M60 62c2 8 10 12 10 23 0 9-5 14-10 14s-11-5-11-13c0-10 9-13 11-24Z" fill="#FFE08A" />
      <Path d="M18 112 98 92M102 112 22 92" stroke="#6B4226" strokeWidth={11} strokeLinecap="round" /><Path d="M14 113h92" stroke="#4E2F1A" strokeWidth={9} strokeLinecap="round" />
    </Svg>
  );
}

function PancakeStack({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Ellipse cx="32" cy="53" rx="29" ry="7" fill="#FFFFFF" />
      {[48, 40, 32].map((y) => <G key={y}><Ellipse cx="32" cy={y + 2} rx="22" ry="7.5" fill="#A8641F" /><Ellipse cx="32" cy={y - 1} rx="22" ry="7.5" fill="#E9B463" /></G>)}
      <Path d="M14 30c4-7 32-8 36 0 1 4-2 4-3 9-1 4-5 4-5 0s-4-3-5 1-6 3-6-2-6-3-8 0-4 1-4-2-6-2-5-6Z" fill="#C46F12" /><Path d="M25 23l12-2 3 6-12 3Z" fill="#FFF0A8" />
    </Svg>
  );
}

function FryingPan({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.3} viewBox="0 0 200 60">
      <Path d="M120 24 192 10" stroke="#5B3820" strokeWidth={11} strokeLinecap="round" /><Path d="M4 20h128c-3 20-16 30-34 30H38C20 50 7 40 4 20Z" fill="#23282B" /><Ellipse cx="68" cy="20" rx="66" ry="9" fill="#444D52" />
    </Svg>
  );
}

/** The French cockade: blue, white and red. */
function Cockade({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d="M11 18 7 31l5-2.5L15 31l1-10ZM21 18l4 13-5-2.5L17 31l-1-10Z" fill="#2D55A8" />
      <Circle cx="16" cy="13" r="12.5" fill="#D8343F" /><Circle cx="16" cy="13" r="8.5" fill="#FFFFFF" /><Circle cx="16" cy="13" r="4.8" fill="#2D55A8" />
    </Svg>
  );
}

/** A burst tomato. */
function Splat({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M32 8c5 0 4 9 9 10s9-7 13-3-4 8-2 12 11 3 10 8-10 2-13 6 4 11 0 14-8-6-13-5-4 12-9 11 0-10-4-13-11 3-13-2 8-6 8-11-11-5-9-10 9 1 13-2-2-15 10-15Z" fill="#D93A2B" />
      <Circle cx="32" cy="33" r="10" fill="#EE6A52" /><Ellipse cx="28" cy="31" rx="1.6" ry="2.6" fill="#FFE3A0" /><Ellipse cx="35" cy="35" rx="1.6" ry="2.6" fill="#FFE3A0" /><Ellipse cx="36" cy="29" rx="1.6" ry="2.6" fill="#FFE3A0" />
      <Circle cx="9" cy="50" r="2.5" fill="#D93A2B" /><Circle cx="56" cy="8" r="2.5" fill="#D93A2B" />
    </Svg>
  );
}

/** The US flag, true to its proportions: 13 stripes, 50 stars. */
function UsFlag({ width }: { width: number }) {
  const stripe = 100 / 13;
  return (
    <Svg width={width} height={width / 1.9} viewBox="0 0 190 100">
      {Array.from({ length: 13 }, (_, i) => <Rect key={i} x="0" y={i * stripe} width="190" height={stripe + 0.2} fill={i % 2 ? '#FFFFFF' : '#B22234'} />)}
      <Rect x="0" y="0" width="76" height={stripe * 7} fill="#3C3B6E" />
      {Array.from({ length: 9 }, (_, r) => Array.from({ length: r % 2 ? 5 : 6 }, (_, c) => (
        <Path key={`${r}-${c}`} d={STAR} fill="#FFFFFF" transform={`translate(${6.33 + c * 12.67 + (r % 2 ? 6.33 : 0) - 3.1} ${5.38 * (r + 1) - 3.1}) scale(0.258)`} />
      )))}
    </Svg>
  );
}

function ChocolateBunny({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Ellipse cx="24" cy="15" rx="5" ry="13" fill="#7A4524" transform="rotate(-8 24 15)" /><Ellipse cx="40" cy="15" rx="5" ry="13" fill="#7A4524" transform="rotate(8 40 15)" />
      <Ellipse cx="24" cy="16" rx="2.3" ry="8.5" fill="#A2663C" transform="rotate(-8 24 16)" /><Ellipse cx="40" cy="16" rx="2.3" ry="8.5" fill="#A2663C" transform="rotate(8 40 16)" />
      <Circle cx="32" cy="38" r="17" fill="#8A5230" /><Ellipse cx="25" cy="29" rx="5" ry="3" fill="#A86C43" />
      <Circle cx="26" cy="36" r="2.2" fill="#2A170C" /><Circle cx="38" cy="36" r="2.2" fill="#2A170C" />
      <Path d="M30 41h4l-2 2.5ZM32 43.5c-1 3-4 3-5 1M32 43.5c1 3 4 3 5 1" stroke="#2A170C" strokeWidth={1.3} fill="#E79AB0" strokeLinecap="round" />
      <Path d="M32 56 20 51v10ZM32 56l12-5v10Z" fill="#F29BC1" /><Circle cx="32" cy="56" r="3" fill="#D9709F" />
    </Svg>
  );
}

function LuckyHat({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <G transform="rotate(-10 32 34)">
        <Path d="M16 10h32l-3 36H19Z" fill="#35A566" /><Path d="M17.4 33h29.2l-.9 9H18.3Z" fill="#15301F" />
        <Rect x="25" y="31" width="14" height="13" rx="2" fill="#F2C14E" /><Rect x="28.5" y="34.5" width="7" height="6" fill="#15301F" />
        <Rect x="6" y="45" width="52" height="7" rx="3.5" fill="#2C8F57" />
        <Circle cx="44" cy="14" r="4" fill="#8FE0AE" /><Circle cx="40" cy="20" r="4" fill="#8FE0AE" /><Circle cx="48" cy="20" r="4" fill="#8FE0AE" /><Path d="M44 18c0 4 0 6-2 9" stroke="#8FE0AE" strokeWidth={1.8} fill="none" />
      </G>
    </Svg>
  );
}

/** A pot of gold with a dancing leprechaun beside it, or a pint of beer where the site doesn't show one. */
function PotOfGold({ height, leprechaun }: { height: number; leprechaun: boolean }) {
  return (
    <Svg width={height * 1.4} height={height} viewBox="0 0 168 120">
      {leprechaun ? (
        <G>
          <Path d="M36 84 30 106M50 84l12 16" stroke="#F4F1E6" strokeWidth={7} strokeLinecap="round" />
          <Path d="M20 105h14v8H18c-3 0-2-7 2-8ZM57 100l12-5 5 7-14 8c-5 2-7-7-3-10Z" fill="#23282B" /><Rect x="24" y="105" width="6" height="5" fill="#F2C14E" /><Rect x="62" y="98" width="6" height="5" fill="#F2C14E" transform="rotate(-24 65 100)" />
          <Path d="M29 62 12 50M57 62 74 44" stroke="#2C8F57" strokeWidth={8} strokeLinecap="round" /><Circle cx="10" cy="48" r="4.5" fill="#F3C4A4" /><Circle cx="76" cy="42" r="4.5" fill="#F3C4A4" />
          <Path d="M28 58h30l4 28H24Z" fill="#35A566" /><Path d="M43 58v28" stroke="#1E6B40" strokeWidth={1.5} /><Rect x="25" y="74" width="36" height="6" fill="#15301F" /><Rect x="38.5" y="72.5" width="9" height="9" rx="1.5" fill="#F2C14E" />
          <Circle cx="43" cy="42" r="14" fill="#F3C4A4" />
          <Path d="M28 38c-3 17 5 27 15 27s18-10 15-27c-2 6-5 8-8 8-2-2-5-2-7 0-2-2-5-2-7 0-3 0-6-2-8-8Z" fill="#D9722B" />
          <Path d="M39 50c2 3 6 3 8 0Z" fill="#8E2F22" /><Circle cx="38" cy="39" r="1.7" fill="#2A170C" /><Circle cx="48" cy="39" r="1.7" fill="#2A170C" /><Circle cx="43" cy="43" r="2.4" fill="#E79A7C" />
          <Path d="M32 6h22l3 24H29Z" fill="#35A566" /><Rect x="29" y="22" width="28" height="7" fill="#15301F" /><Rect x="38.5" y="20.5" width="9" height="9" rx="1.5" fill="#F2C14E" /><Rect x="21" y="28" width="44" height="6" rx="3" fill="#2C8F57" />
        </G>
      ) : (
        <G>
          <Path d="M66 56h8c10 0 12 8 11 17-1 10-6 16-15 16h-7" stroke="#C9DCE4" strokeWidth={6} fill="none" />
          <Path d="M20 36h50l-4 74c0 3-2 4-4 4H28c-2 0-4-1-4-4Z" fill="#E3A025" /><Path d="M28 50l2 54M62 50l-2 54" stroke="#F6CF72" strokeWidth={4} strokeLinecap="round" />
          <Circle cx="38" cy="66" r="2" fill="#FBE3A6" /><Circle cx="51" cy="80" r="2.4" fill="#FBE3A6" /><Circle cx="42" cy="94" r="1.8" fill="#FBE3A6" /><Circle cx="50" cy="60" r="1.6" fill="#FBE3A6" />
          <Path d="M18 44c-6-8 0-17 8-16 2-9 14-11 19-5 6-6 17-2 17 5 9 0 13 9 9 16-1 6-7 6-9 2-1 11-9 11-10 2-6 5-14 4-17-1-4 5-15 5-17-3Z" fill="#FFFFFF" stroke="#E6DCC4" strokeWidth={1.5} />
        </G>
      )}
      {[[-20, 0], [-10, -7], [0, -2], [10, -8], [20, 0], [0, -13]].map(([dx, dy]) => <Circle key={`${dx} ${dy}`} cx={123 + dx} cy={74 + dy} r="8.5" fill="#F2C14E" stroke="#C98F14" strokeWidth={1.5} />)}
      <Path d="M91 78h64c9 18 3 36-13 36h-38c-16 0-22-18-13-36Z" fill="#23282B" /><Rect x="85" y="73" width="76" height="10" rx="5" fill="#3B4347" />
      <G transform="translate(112 86) scale(0.95)"><Circle cx="12" cy="6.8" r="4.6" fill="#5DB483" /><Circle cx="7" cy="13" r="4.6" fill="#5DB483" /><Circle cx="17" cy="13" r="4.6" fill="#5DB483" /><Path d="M12 11c0 5-.5 8-3 11" stroke="#5DB483" strokeWidth={2} fill="none" /></G>
    </Svg>
  );
}

function SantaFace({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M12 33C10 54 21 62 32 62s22-8 20-29Z" fill="#FFFFFF" />
      <Ellipse cx="32" cy="33" rx="15.5" ry="13" fill="#F3C4A4" />
      <Path d="M11 27C13 11 24 3 36 4c10 1 17 8 20 20l-5 1c-1-4-3-7-6-8 3 4 5 7 6 11Z" fill="#D2333F" />
      <Rect x="9" y="22" width="45" height="9" rx="4.5" fill="#FFFFFF" />
      <Circle cx="55" cy="26" r="5" fill="#FFFFFF" />
      <Circle cx="25.5" cy="36" r="1.9" fill="#3A2A22" /><Circle cx="38.5" cy="36" r="1.9" fill="#3A2A22" />
      <Circle cx="21.5" cy="41" r="2.8" fill="#EE9C86" opacity={0.7} /><Circle cx="42.5" cy="41" r="2.8" fill="#EE9C86" opacity={0.7} />
      <Path d="M32 44c-3-3-10-2-13 2 5 3 10 2 13-1 3 3 8 4 13 1-3-4-10-5-13-2Z" fill="#FFFFFF" stroke="#DDE3E8" strokeWidth={1} />
      <Path d="M28.5 48.5c2 2.5 5 2.5 7 0Z" fill="#B5434A" />
      <Circle cx="32" cy="40.5" r="3" fill="#E79A7C" />
    </Svg>
  );
}

function Reindeer({ x, red }: { x: number; red?: boolean }) {
  return (
    <G x={x}>
      <Path d="M10 42 2 52M15 43l-4 12M32 42l9 8M28 43l8 11" stroke="#6B4226" strokeWidth={3} strokeLinecap="round" fill="none" />
      <Ellipse cx="21" cy="37" rx="14" ry="8" fill="#8A5A36" />
      <Path d="M7 33 3 29" stroke="#8A5A36" strokeWidth={4} strokeLinecap="round" />
      <Path d="M27 35 35 19l7 4-7 18Z" fill="#8A5A36" />
      <Ellipse cx="42" cy="20" rx="8" ry="5" fill="#8A5A36" />
      <Path d="M37 16C35 11 36 8 34 4M35.5 10l-5-2M40 15c1-5 3-7 3-11M41.5 9l5-3" stroke="#5B3820" strokeWidth={2} strokeLinecap="round" fill="none" />
      <Circle cx="42" cy="18.5" r="1.2" fill="#20140C" />
      <Circle cx="49.5" cy="20.5" r={red ? 2.8 : 2} fill={red ? '#E02B36' : '#20140C'} />
      <Path d="M29 31 37 36" stroke="#D2333F" strokeWidth={2.5} />
    </G>
  );
}

/** Santa, his sack and two reindeer, flying to the right. */
function Sleigh({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.32} viewBox="0 0 225 72">
      <Path d="M62 40C90 30 110 30 140 34M140 34 205 34" stroke="#6B4226" strokeWidth={1.5} fill="none" />
      <Reindeer x={98} /><Reindeer x={164} red />
      <Path d="M8 34C4 18 18 10 27 17c8 5 6 14 4 20Z" fill="#9A6A3C" /><Path d="M15 16l9-3 2 5-9 1Z" fill="#7C5128" />
      <Path d="M34 40c-1-12 4-18 12-18s13 7 12 18Z" fill="#D2333F" />
      <Path d="M50 29 65 35" stroke="#D2333F" strokeWidth={6} strokeLinecap="round" /><Circle cx="67" cy="36" r="3.5" fill="#2E3A37" />
      <Circle cx="47" cy="16" r="7" fill="#F3C4A4" /><Path d="M40 17c-1 10 6 13 10 12 5-1 6-6 5-11-3 3-10 3-15-1Z" fill="#FFFFFF" />
      <Path d="M39 13c1-9 9-12 16-6l-4 6Z" fill="#D2333F" transform="scale(-1 1) translate(-94 0)" />
      <Rect x="39" y="10.5" width="16" height="4" rx="2" fill="#FFFFFF" /><Circle cx="38" cy="7.5" r="2.8" fill="#FFFFFF" />
      <Circle cx="51" cy="17" r="1.1" fill="#20140C" />
      <Path d="M4 32c8 6 18 7 30 5 14-2 24-1 34-3 4 12-4 22-16 22H22C10 56 4 46 4 32Z" fill="#A61F2C" />
      <Path d="M4 32c8 6 18 7 30 5 14-2 24-1 34-3" stroke="#F2C14E" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M20 56v7M52 56v7M8 64h58c7 0 10-4 9-9" stroke="#D9A62E" strokeWidth={3} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** A string of lights along the top edge of the greeting. */
function Lights({ colors, width }: { colors: string[]; width: number }) {
  const n = Math.max(6, Math.round(width / 26)), step = width / n;
  let d = 'M0 2';
  for (let i = 0; i < n; i++) d += ` q${step / 2} 7 ${step} 0`;
  return (
    <Svg width={width} height={15} style={{ position: 'absolute', top: 0, left: 0 }}>
      <Path d={d} stroke="rgba(255,255,255,0.45)" strokeWidth={1} fill="none" />
      {Array.from({ length: n }, (_, i) => <Ellipse key={i} cx={step * (i + 0.5)} cy={9} rx={2.6} ry={3.8} fill={colors[i % colors.length]} />)}
    </Svg>
  );
}

// ---------- Greeting ----------

export function HolidayGreeting({ holiday, siteName, onPlay, onClose }: { holiday: Holiday; siteName: string; onPlay: () => void; onClose?: () => void }) {
  const look = LOOKS[holiday.code];
  const [w, setW] = useState(0);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ backgroundColor: look.bg, borderRadius: 18, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingTop: look.big ? 20 : 16, paddingBottom: look.big ? 16 : 8, paddingLeft: look.big ? 16 : 12, paddingRight: 4, gap: look.big ? 14 : 10 }}>
      {w && look.lights.length ? <Lights colors={look.lights} width={w} /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={holiday.code === 'christmas' ? 'Play the snow again' : 'Play the holiday effect again'} onPress={onPlay} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        {look.big ? <UsFlag width={w < 420 ? 68 : 92} /> : holiday.code === 'christmas' ? <SantaFace size={52} /> : holiday.code === 'st_patricks' ? <LuckyHat size={54} /> : holiday.code === 'easter' ? <ChocolateBunny size={52} /> : holiday.code === 'new_year' || holiday.code === 'hogmanay' ? (
          <View style={{ flexDirection: 'row', gap: 4, transform: [{ rotate: '14deg' }] }}>{look.fall.slice(holiday.code === 'hogmanay' ? 1 : 0).slice(0, 3).map((c) => <Piece key={c} code="new_year" color={c} size={22} />)}</View>
        ) : holiday.code === 'pancake_day' ? <PancakeStack size={52} /> : holiday.code === 'bastille_day' ? <Cockade size={46} /> : holiday.code === 'oktoberfest' ? <Steins height={36} /> : holiday.code === 'bonfire_night' ? <Bonfire height={48} />
          : holiday.code === 'la_tomatina' ? <Piece code="la_tomatina" color="#F0604C" size={44} /> : <Piece code={holiday.code} color={look.lights[0]} size={40} />}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt bold size={look.big ? 20 : 17} color={look.ink}>{holiday.title}</Txt>
        <Txt size={13} color={look.ink}>{`${holiday.text} ${holiday.signOff ?? 'From all of us at'} ${siteName}.`}</Txt>
      </View>
      {onClose ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Close the holiday greeting" onPress={onClose} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="x" size={18} color={look.ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------- Falling pieces ----------

/** Fills its parent. Mount it with a new key to play it again; it takes itself away when it's done. */
export function HolidayFall({ code, leprechaun = false, onDone }: { code: HolidayCode; leprechaun?: boolean; onDone?: () => void }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [done, setDone] = useState(false);
  if (done) return null;
  return (
    <View aria-hidden pointerEvents="none" onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox((b) => b ?? { w, h }); }}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', zIndex: 20 }}>
      {box ? <Falling code={code} leprechaun={leprechaun} w={box.w} h={box.h} onDone={() => { setDone(true); onDone?.(); }} /> : null}
    </View>
  );
}

function Falling({ code, leprechaun, w, h, onDone }: { code: HolidayCode; leprechaun: boolean; w: number; h: number; onDone: () => void }) {
  const look = LOOKS[code];
  // One clock moves every piece, which keeps older phones smooth.
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(clock, { toValue: 1, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: NATIVE });
    run.start(({ finished }) => { if (finished) onDone(); });
    return () => run.stop();
  }, [clock]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wider pages get more pieces, up to a point.
  const count = Math.round(look.pieces * Math.min(2, Math.max(1, w / 500)));
  const pieces = useMemo<ReactNode[]>(() => Array.from({ length: count }, (_, i) => {
    const r = Math.random;
    const size = code === 'christmas' ? 6 + r() * 10 : 14 + r() * 14;
    const start = (i / count) * 0.55, end = Math.min(1, start + 0.32 + r() * 0.13);
    const at = [0, 0.25, 0.5, 0.75, 1].map((p) => start + (end - start) * p);
    const sway = 10 + r() * 22, dir = r() < 0.5 ? -1 : 1, turn = code === 'halloween' || code === 'easter' || code === 'fete_musique' || code === 'burns_night' ? 20 : code === 'memorial_day' ? 90 : 360;
    return (
      <Animated.View key={i} style={{
        position: 'absolute', top: 0, left: r() * w, opacity: 0.95,
        transform: [
          { translateY: clock.interpolate({ inputRange: [start, end], outputRange: [-40, h + 40], extrapolate: 'clamp' }) },
          { translateX: clock.interpolate({ inputRange: at, outputRange: [0, sway * dir, 0, -sway * dir, 0], extrapolate: 'clamp' }) },
          { rotate: clock.interpolate({ inputRange: [start, end], outputRange: ['0deg', `${turn * dir}deg`], extrapolate: 'clamp' }) },
        ],
      }}>
        <Piece code={code} color={look.fall[i % look.fall.length]} size={size} />
      </Animated.View>
    );
  }), [clock, code, count, h, look, w]);

  const pot = Math.min(170, h * 0.32);
  const sleigh = Math.min(260, w * 0.56);
  return (
    <>
      {pieces}
      {FIREWORKS[code] ? <Fireworks clock={clock} w={w} h={h} colors={FIREWORKS[code]!} /> : null}
      {code === 'st_patricks' ? <Centerpiece clock={clock} w={w} width={pot * 1.4} height={pot} sway={leprechaun ? 4 : 2}><PotOfGold height={pot} leprechaun={leprechaun} /></Centerpiece> : null}
      {code === 'oktoberfest' ? <Centerpiece clock={clock} w={w} width={pot * 1.6} height={pot} sway={4}><Steins height={pot} /></Centerpiece> : null}
      {code === 'bonfire_night' ? <Centerpiece clock={clock} w={w} width={pot} height={pot} sway={1}><Bonfire height={pot} /></Centerpiece> : null}
      {code === 'pancake_day' ? <PancakeFlip clock={clock} w={w} width={pot * 1.3} /> : null}
      {code === 'la_tomatina' ? <Splats clock={clock} w={w} h={h} /> : null}
      {code === 'christmas' ? (
        <Animated.View style={{
          position: 'absolute', left: 0, top: Math.min(250, h * 0.36),
          transform: [
            { translateX: clock.interpolate({ inputRange: [0.06, 0.5], outputRange: [-sleigh - 20, w + 20], extrapolate: 'clamp' }) },
            { translateY: clock.interpolate({ inputRange: [0.06, 0.17, 0.28, 0.39, 0.5], outputRange: [30, 0, 18, -8, -30], extrapolate: 'clamp' }) },
            { rotate: '-4deg' },
          ],
        }}>
          <Sleigh width={sleigh} />
        </Animated.View>
      ) : null}
    </>
  );
}

/** Something bigger that pops up at the bottom of the page, dances (or just sways) and drops away. */
function Centerpiece({ clock, w, width, height, sway, children }: { clock: Animated.Value; w: number; width: number; height: number; sway: number; children: ReactNode }) {
  return (
    <Animated.View style={{
      position: 'absolute', left: (w - width) / 2, bottom: 0,
      opacity: clock.interpolate({ inputRange: [0.03, 0.06, 0.42, 0.48], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
      transform: [
        { translateY: clock.interpolate({ inputRange: [0.03, 0.09, 0.12, 0.42, 0.48], outputRange: [height, -10, 0, 0, height], extrapolate: 'clamp' }) },
        { rotate: clock.interpolate({ inputRange: [0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4], outputRange: [0, -1, 1, -1, 1, -1, 1, 0].map((n) => `${n * sway}deg`), extrapolate: 'clamp' }) },
      ],
    }}>
      {children}
    </Animated.View>
  );
}

/** A frying pan tossing a pancake, three times. */
function PancakeFlip({ clock, w, width }: { clock: Animated.Value; w: number; width: number }) {
  const tosses = [0.12, 0.22, 0.32], at = tosses.flatMap((t) => [t, t + 0.02, t + 0.04, t + 0.06, t + 0.08]);
  return (
    <Centerpiece clock={clock} w={w} width={width} height={width * 0.9} sway={0}>
      <View style={{ width, height: width * 0.9, justifyContent: 'flex-end' }}>
        <Animated.View style={{
          position: 'absolute', left: width * 0.14, bottom: width * 0.13,
          transform: [
            { translateY: clock.interpolate({ inputRange: at, outputRange: tosses.flatMap(() => [0, -0.75, -1, -0.75, 0].map((n) => n * width * 0.48)), extrapolate: 'clamp' }) },
            { rotate: clock.interpolate({ inputRange: at, outputRange: tosses.flatMap((_, i) => [0, 90, 180, 270, 360].map((d) => `${d + i * 360}deg`)), extrapolate: 'clamp' }) },
          ],
        }}>
          <Svg width={width * 0.4} height={width * 0.14} viewBox="0 0 80 28"><Ellipse cx="40" cy="16" rx="39" ry="11" fill="#A8641F" /><Ellipse cx="40" cy="12" rx="39" ry="11" fill="#E9B463" /><Ellipse cx="30" cy="11" rx="10" ry="3" fill="#D4913B" /></Svg>
        </Animated.View>
        <FryingPan width={width} />
      </View>
    </Centerpiece>
  );
}

/** Tomatoes that hit the page, stay a moment and fade. */
function Splats({ clock, w, h }: { clock: Animated.Value; w: number; h: number }) {
  const hits = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ at: 0.04 + i * 0.075, x: w * (0.05 + Math.random() * 0.75), y: h * (0.12 + Math.random() * 0.68), size: 60 + Math.random() * 50, turn: Math.random() * 360 })), [h, w]);
  return (
    <>
      {hits.map((b, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: b.x, top: b.y,
          opacity: clock.interpolate({ inputRange: [b.at - 0.001, b.at, b.at + 0.1, b.at + 0.17], outputRange: [0, 0.92, 0.92, 0], extrapolate: 'clamp' }),
          transform: [{ rotate: `${b.turn}deg` }, { scale: clock.interpolate({ inputRange: [b.at, b.at + 0.008, b.at + 0.014], outputRange: [0.2, 1.12, 1], extrapolate: 'clamp' }) }],
        }}><Splat size={b.size} /></Animated.View>
      ))}
    </>
  );
}

const FIREWORKS: Partial<Record<HolidayCode, string[]>> = {
  july_4: ['#C62F3A', '#2D55A8', '#E0B13C'],
  bastille_day: ['#2D55A8', '#D8343F', '#8FB4E8'],
  bonfire_night: ['#F08A24', '#7A4FC0', '#2F9C88'],
  hogmanay: ['#2F6DB5', '#E0B13C', '#C0392B'],
};

/** Bursts across the upper part of the page, one after another, driven by the same clock. */
function Fireworks({ clock, w, h, colors }: { clock: Animated.Value; w: number; h: number; colors: string[] }) {
  const bursts = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    at: 0.02 + i * 0.095, x: w * (0.15 + Math.random() * 0.7), y: h * (0.12 + Math.random() * 0.4),
    reach: Math.min(150, w * 0.24) * (0.7 + Math.random() * 0.5), color: colors[i % colors.length], sparks: 18,
  })), [colors, h, w]);
  return (
    <>
      {bursts.map((b, i) => (
        <View key={i} style={{ position: 'absolute', left: b.x, top: b.y }}>
          {Array.from({ length: b.sparks }, (_, n) => {
            const angle = (n / b.sparks) * Math.PI * 2, far = b.reach * (n % 2 ? 1 : 0.62);
            const range = [b.at, b.at + 0.05, b.at + 0.12];
            const move = (d: number, fall: number) => clock.interpolate({ inputRange: range, outputRange: [0, d * 0.85, d + fall], extrapolate: 'clamp' });
            return (
              <Animated.View key={n} style={{
                position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: n % 2 ? b.color : '#FFFFFF', borderWidth: 1.5, borderColor: b.color,
                opacity: clock.interpolate({ inputRange: [b.at - 0.001, b.at, b.at + 0.07, b.at + 0.12], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [{ translateX: move(Math.cos(angle) * far, 0) }, { translateY: move(Math.sin(angle) * far, 24) }],
              }} />
            );
          })}
        </View>
      ))}
    </>
  );
}

// ---------- Like button ----------

export interface HolidayLike { bg: string; heart: string; /** The hat or badge, for a round button (or icon) this many pixels across. */ topper: (size: number) => ReactNode }

/** Today's look for every Like button, or null to leave them alone (Memorial Day and Veterans Day stay plain). */
export function useHolidayLike(): HolidayLike | null {
  const code = useHoliday()?.code;
  const look = code && LIKE[code];
  return look ? { ...look, topper: (size) => <LikeTopper code={code} size={size} /> } : null;
}

const LIKE: Partial<Record<HolidayCode, { bg: string; heart: string }>> = {
  christmas: { bg: '#1F7A4C', heart: '#FFFFFF' },
  new_year: { bg: '#1F2A4D', heart: '#FFD25E' },
  valentines: { bg: '#D9365F', heart: '#FFFFFF' },
  st_patricks: { bg: '#1E6B40', heart: '#FFFFFF' },
  easter: { bg: '#8A5BB0', heart: '#FFFFFF' },
  canada_day: { bg: '#B3202C', heart: '#FFFFFF' },
  july_4: { bg: '#22396E', heart: '#FFFFFF' },
  thanksgiving_ca: { bg: '#A9501A', heart: '#FFFFFF' },
  halloween: { bg: '#D9661E', heart: '#FFFFFF' },
  thanksgiving: { bg: '#A9501A', heart: '#FFFFFF' },
  hogmanay: { bg: '#17407E', heart: '#FFD25E' },
  burns_night: { bg: '#6B3F8C', heart: '#FFFFFF' },
  pancake_day: { bg: '#A8601A', heart: '#FFFFFF' },
  fete_musique: { bg: '#3B41A0', heart: '#FFFFFF' },
  bastille_day: { bg: '#1F3A7A', heart: '#FFFFFF' },
  la_tomatina: { bg: '#C22C20', heart: '#FFFFFF' },
  oktoberfest: { bg: '#1F5FA8', heart: '#FFFFFF' },
  bonfire_night: { bg: '#C4541A', heart: '#FFFFFF' },
};

/** A small hat, ears or badge on the edge of the round Like button. It never covers the heart or takes the tap. */
function LikeTopper({ code, size }: { code: HolidayCode; size: number }) {
  const k = size / 64, b = Math.max(k, 0.6); // drawn for Discover's 64 px button; badges stop shrinking while still readable
  const top = (children: ReactNode) => (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', left: -9 * k, top: -29 * k, width: 80 * k, height: 46 * k }}>
      <Svg width={80 * k} height={46 * k} viewBox="0 0 80 46">{children}</Svg>
    </View>
  );
  const badge = <View aria-hidden pointerEvents="none" style={{ position: 'absolute', right: -9 * b, top: -9 * b }}><Badged code={code} scale={b} /></View>;
  switch (code) {
    case 'christmas': return top(
      <G>
        <Path d="M20 36C22 14 38 4 58 10c8 3 11 9 12 17l-7-4c-1 4-2 8-3 13Z" fill="#D2333F" />
        <Path d="M14 37c8-7 43-9 52-1 3 3 1 8-3 7-13-4-32-4-45 1-5 1-7-4-4-7Z" fill="#FFFFFF" stroke="#D9E2E8" strokeWidth={1} /><Circle cx="70" cy="29" r="5.5" fill="#FFFFFF" stroke="#D9E2E8" strokeWidth={1} />
      </G>);
    case 'new_year': case 'hogmanay': return top(
      <G transform="rotate(12 40 40)">
        <Path d="M27 40 41 6l13 33c-8 4-19 5-27 1Z" fill="#D9527E" /><Path d="M32 28l17-3M29 35l22-3" stroke="#FFD25E" strokeWidth={3} />
        <Circle cx="41" cy="7" r="5" fill="#FFD25E" />
      </G>);
    case 'st_patricks': return top(
      <G transform="rotate(8 40 36)">
        <Path d="M27 8h27l3 26H24Z" fill="#35A566" /><Path d="M25 24h31l1 9H24Z" fill="#15301F" /><Rect x="35" y="23" width="11" height="11" rx="2" fill="#F2C14E" /><Rect x="14" y="33" width="53" height="7" rx="3.5" fill="#2C8F57" />
      </G>);
    case 'easter': return top(
      <G>
        <Ellipse cx="27" cy="22" rx="8" ry="21" fill="#8A5230" transform="rotate(-12 27 22)" /><Ellipse cx="53" cy="22" rx="8" ry="21" fill="#8A5230" transform="rotate(12 53 22)" />
        <Ellipse cx="27" cy="23" rx="4" ry="14" fill="#E9A9BE" transform="rotate(-12 27 23)" /><Ellipse cx="53" cy="23" rx="4" ry="14" fill="#E9A9BE" transform="rotate(12 53 23)" />
      </G>);
    case 'halloween': return top(
      <G transform="rotate(-8 40 36)">
        <Path d="M24 35 44 2l3 14 10 19c-10 3-23 3-33 0Z" fill="#3A2450" /><Path d="M25 30c10 3 20 3 30 0l3 6c-11 3-25 3-36 0Z" fill="#C9A2EE" /><Ellipse cx="40" cy="37" rx="30" ry="5" fill="#3A2450" />
      </G>);
    case 'burns_night': return top( // a tartan tam o' shanter
      <G transform="rotate(-6 40 36)">
        <Path d="M10 27C12 10 66 8 70 25c1 8-14 10-30 10S9 35 10 27Z" fill="#B3262F" />
        <Path d="M24 13v21M40 10v25M56 12v21M12 21c18-5 38-6 56-2M11 29c18 4 40 4 58-1" stroke="#1F5A3A" strokeWidth={3.5} fill="none" opacity={0.8} /><Path d="M32 11v23M48 11v23M11 25c18-1 40-2 58-2" stroke="#F2C14E" strokeWidth={1.2} fill="none" />
        <Path d="M20 33c12 4 28 4 40 0l-1 6c-12 3-26 3-38 0Z" fill="#1B2A4A" /><Circle cx="40" cy="9" r="6" fill="#D93A3A" />
      </G>);
    case 'oktoberfest': return top( // a Bavarian felt hat with a feather
      <G transform="rotate(6 40 36)">
        <Path d="M55 25C58 12 66 4 73 3c0 9-6 19-15 25Z" fill="#F2F2EC" stroke="#C9CDBF" strokeWidth={1} /><Path d="M21 34c0-16 6-26 12-26 4 0 5 3 8 3s4-3 8-3c6 0 10 12 11 26Z" fill="#4F7A4A" />
        <Path d="M21 28c12 3 26 3 38 0l1 6c-12 3-28 3-40 0Z" fill="#E0B13C" /><Path d="M9 34c18 5 44 5 62 0 3 6-12 8-31 8S6 40 9 34Z" fill="#3E6640" />
      </G>);
    default: return badge;
  }
}

function Badged({ code, scale }: { code: HolidayCode; scale: number }) {
  const piece = { valentines: ['valentines', '#D9365F'], july_4: ['july_4', '#C62F3A'], canada_day: ['canada_day', '#B3202C'], pancake_day: ['pancake_day', '#E0A552'], fete_musique: ['fete_musique', '#D9527E'], la_tomatina: ['la_tomatina', '#D93A2B'], bonfire_night: ['bonfire_night', '#F08A24'] }[code as string] ?? ['thanksgiving', '#C4601D'];
  return (
    <View style={{ width: 28 * scale, height: 28 * scale, borderRadius: 14 * scale, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6DFD4', alignItems: 'center', justifyContent: 'center' }}>
      {code === 'bastille_day' ? <Cockade size={20 * scale} /> : <Piece code={piece[0] as HolidayCode} color={piece[1]} size={18 * scale} />}
    </View>
  );
}
