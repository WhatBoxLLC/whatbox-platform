// Illustrated hero scenes for the public landing pages. Drawn people, never member photos, and never
// presented as members. Sensitive sites (AfterH) get no scene at all.
import type { ReactNode } from 'react';

const SKIN = { a: '#5C3A21', b: '#8D5524', c: '#C68642', d: '#E0AC69', e: '#F1C27D', f: '#FFDBAC' };
const HAIR = { dark: '#2A1C17', brown: '#5A3825', auburn: '#8C3B1F', blond: '#C9A15B', grey: '#9A9A9A' };
const INK = '#2A2730';

type Hair = 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'bob';
type Arm = 'down' | 'wave' | 'cup' | 'glass' | 'sign' | 'hold' | 'cane' | 'reach' | 'pad' | 'cheer';
type Pose = 'stand' | 'chair' | 'wheelchair' | 'couch'; // couch: seated, the scene draws the seat

interface PersonProps {
  x: number; ground: number; dir?: 1 | -1; pose?: Pose;
  /** Proportions: little people have shorter arms and legs, same head and torso. */
  little?: boolean;
  skin: string; hair: Hair; hairColor: string; top: string; pants: string;
  left?: Arm; right?: Arm; beard?: boolean; glasses?: 'clear' | 'dark'; hearingAid?: boolean; skirt?: boolean;
  /** A big open-mouthed laugh with happy eyes, instead of the usual smile. */
  laugh?: boolean;
  /** Where a 'hold' or 'reach' hand ends, in scene coordinates. */
  handTo?: [number, number];
  /** Drink color for a 'glass' hand. */
  glassFill?: string;
}

function HairBack({ cx, cy, r, hair, color }: { cx: number; cy: number; r: number; hair: Hair; color: string }) {
  if (hair === 'long') return <path d={`M${cx - r - 2} ${cy - 2} Q${cx - r - 4} ${cy + r + 16} ${cx - r + 4} ${cy + r + 20} L${cx + r - 4} ${cy + r + 20} Q${cx + r + 4} ${cy + r + 16} ${cx + r + 2} ${cy - 2} Z`} fill={color} />;
  if (hair === 'bun') return <circle cx={cx} cy={cy - r - 5} r={8} fill={color} />;
  if (hair === 'bob') return <path d={`M${cx - r - 3} ${cy - 3} Q${cx - r - 4} ${cy + r + 2} ${cx - r + 2} ${cy + r + 4} L${cx + r - 2} ${cy + r + 4} Q${cx + r + 4} ${cy + r + 2} ${cx + r + 3} ${cy - 3} Z`} fill={color} />;
  return null;
}

function HairFront({ cx, cy, r, hair, color, dir }: { cx: number; cy: number; r: number; hair: Hair; color: string; dir: number }) {
  if (hair === 'bald') return null;
  if (hair === 'curly') {
    const pts = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t) => [cx + t * r * 0.95, cy - r * 0.55 - Math.cos(t * 1.4) * r * 0.5]);
    return <g fill={color}>{pts.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={r * 0.42} />)}</g>;
  }
  // A cap of hair with a side part toward the facing direction.
  return <path d={`M${cx - r} ${cy - 1} Q${cx - r} ${cy - r - 3} ${cx} ${cy - r - 2} Q${cx + r} ${cy - r - 3} ${cx + r} ${cy - 1} Q${cx + dir * r * 0.4} ${cy - r * 0.55} ${cx - dir * r * 0.2} ${cy - r * 0.35} Q${cx - dir * r * 0.7} ${cy - r * 0.2} ${cx - r} ${cy - 1} Z`} fill={color} />;
}

function Face({ cx, cy, r, dir, glasses, beard, hairColor, hearingAid, laugh }: { cx: number; cy: number; r: number; dir: number; glasses?: 'clear' | 'dark'; beard?: boolean; hairColor: string; hearingAid?: boolean; laugh?: boolean }) {
  const ex = cx + dir * 3;
  return (
    <g>
      {beard ? <path d={`M${cx - r + 2} ${cy + 1} Q${cx} ${cy + r + 8} ${cx + r - 2} ${cy + 1} Q${cx} ${cy + r - 2} ${cx - r + 2} ${cy + 1} Z`} fill={hairColor} /> : null}
      {glasses === 'dark'
        ? <g fill={INK}><rect x={ex - 10} y={cy - 5} width={8} height={6} rx={2} /><rect x={ex + 2} y={cy - 5} width={8} height={6} rx={2} /><rect x={ex - 2} y={cy - 4} width={4} height={1.6} /></g>
        : laugh
          ? <path d={`M${ex - 7} ${cy - 1}q2 -4 4 0M${ex + 3} ${cy - 1}q2 -4 4 0`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
          : <g fill={INK}><circle cx={ex - 5} cy={cy - 2} r={1.6} /><circle cx={ex + 5} cy={cy - 2} r={1.6} /></g>}
      {glasses === 'clear' ? <g fill="none" stroke={INK} strokeWidth={1.3}><circle cx={ex - 5} cy={cy - 2} r={4} /><circle cx={ex + 5} cy={cy - 2} r={4} /><path d={`M${ex - 1} ${cy - 2}h2`} /></g> : null}
      {laugh
        ? <path d={`M${ex - 6} ${cy + 3}Q${ex} ${cy + 13} ${ex + 6} ${cy + 3}Z`} fill="#6B2335" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        : <path d={`M${ex - 5} ${cy + 4} Q${ex} ${cy + 9} ${ex + 5} ${cy + 4}`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />}
      {hearingAid ? <path d={`M${cx - dir * (r - 1)} ${cy - 6} q${-dir * 5} 3 ${-dir * 2} 9`} fill="none" stroke="#6E8FB8" strokeWidth={3.2} strokeLinecap="round" /> : null}
    </g>
  );
}

/** One flat-style person. Every body is built from the same parts, so no one is drawn as a caricature. */
function Person(p: PersonProps) {
  const dir = p.dir ?? 1;
  const pose = p.pose ?? 'stand';
  const r = 14;
  const T = p.little ? 40 : 46; // torso
  const L = p.little ? 30 : 58; // leg
  const A = p.little ? 27 : 42; // arm
  const thigh = p.little ? 16 : 26;
  const seat = pose === 'stand' ? 0 : p.little ? 24 : 36;
  const hipY = pose === 'stand' ? p.ground - L : p.ground - seat - 4;
  const shY = hipY - T;
  const cx = p.x;
  const cy = shY - 5 - r;
  const limb = { strokeLinecap: 'round' as const, fill: 'none' };
  const parts: ReactNode[] = [];

  // Seat first (behind the body).
  if (pose === 'chair') {
    parts.push(<g key="chair" stroke="#8A6A4F" strokeWidth={4} strokeLinecap="round" fill="none"><path d={`M${cx - dir * 14} ${hipY + 4}h${dir * 34}`} /><path d={`M${cx - dir * 14} ${hipY + 4}V${shY + 4}`} /><path d={`M${cx - dir * 10} ${hipY + 6}V${p.ground}`} /><path d={`M${cx + dir * 16} ${hipY + 6}V${p.ground}`} /></g>);
  }
  if (pose === 'wheelchair') {
    const wr = p.little ? 22 : 27;
    parts.push(
      <g key="wc">
        <path d={`M${cx - dir * 16} ${shY + 2}V${hipY + 6}h${dir * 38}l${dir * 6} ${seat - 6}`} stroke="#3B4652" strokeWidth={4} fill="none" strokeLinejoin="round" />
        <circle cx={cx - dir * 2} cy={p.ground - wr} r={wr} fill="none" stroke="#3B4652" strokeWidth={5} />
        <circle cx={cx - dir * 2} cy={p.ground - wr} r={wr - 6} fill="none" stroke="#9AA7B4" strokeWidth={1.5} />
        <circle cx={cx - dir * 2} cy={p.ground - wr} r={3} fill="#3B4652" />
        <circle cx={cx + dir * 30} cy={p.ground - 6} r={6} fill="#3B4652" />
      </g>,
    );
  }

  parts.push(<HairBack key="hb" cx={cx} cy={cy} r={r} hair={p.hair} color={p.hairColor} />);

  // Legs.
  if (pose === 'stand') {
    if (p.skirt) {
      parts.push(<path key="skirt" d={`M${cx - 15} ${hipY - 4}L${cx - 19} ${hipY + L * 0.55}H${cx + 19}L${cx + 15} ${hipY - 4}Z`} fill={p.pants} />);
      parts.push(<g key="legs" stroke={p.skin} strokeWidth={8} {...limb}><path d={`M${cx - 7} ${hipY + L * 0.5}V${p.ground - 3}`} /><path d={`M${cx + 7} ${hipY + L * 0.5}V${p.ground - 3}`} /></g>);
    } else {
      parts.push(<g key="legs" stroke={p.pants} strokeWidth={12} {...limb}><path d={`M${cx - 7} ${hipY}L${cx - 9} ${p.ground - 4}`} /><path d={`M${cx + 7} ${hipY}L${cx + 9} ${p.ground - 4}`} /></g>);
    }
    parts.push(<g key="feet" fill={INK}><ellipse cx={cx - 9 + dir * 3} cy={p.ground - 2} rx={8} ry={4} /><ellipse cx={cx + 9 + dir * 3} cy={p.ground - 2} rx={8} ry={4} /></g>);
  } else {
    const kx = cx + dir * thigh;
    const fy = pose === 'wheelchair' ? p.ground - 10 : p.ground - 3;
    parts.push(<g key="legs" stroke={p.pants} strokeWidth={12} {...limb}><path d={`M${cx} ${hipY}H${kx}L${kx + dir * 4} ${fy}`} /></g>);
    parts.push(<ellipse key="feet" cx={kx + dir * 10} cy={fy + 1} rx={8} ry={4} fill={INK} />);
  }

  // Torso.
  parts.push(<rect key="torso" x={cx - 15} y={shY} width={30} height={T + 6} rx={11} fill={p.top} />);
  parts.push(<rect key="neck" x={cx - 4} y={cy + r - 4} width={8} height={8} fill={p.skin} />);

  // Arms.
  const arm = (side: -1 | 1, kind: Arm, key: string) => {
    const sx = cx + side * 12;
    const sy = shY + 7;
    let d = ''; let hand: [number, number] = [sx, sy + A];
    let extra: ReactNode = null;
    switch (kind) {
      case 'down': hand = [sx + side * 6, sy + A]; d = `M${sx} ${sy}L${hand[0]} ${hand[1]}`; break;
      case 'wave': { const ex = sx + side * 14; const ey = sy + A * 0.35; hand = [ex + side * 4, sy - A * 0.45]; d = `M${sx} ${sy}L${ex} ${ey}L${hand[0]} ${hand[1]}`; break; }
      case 'cup': { const ex = sx + side * 4; const ey = sy + A * 0.55; hand = [cx + side * 2 + dir * 12, sy + A * 0.25]; d = `M${sx} ${sy}L${ex} ${ey}L${hand[0]} ${hand[1]}`; extra = <g><rect x={hand[0] - 5} y={hand[1] - 13} width={10} height={12} rx={2} fill="#FFFFFF" stroke={INK} strokeWidth={1.4} /><path d={`M${hand[0] + 5} ${hand[1] - 10}q5 2 0 6`} fill="none" stroke={INK} strokeWidth={1.4} /></g>; break; }
      case 'glass': { const ex = sx + side * 4; const ey = sy + A * 0.55; hand = [cx + side * 2 + dir * 14, sy + A * 0.2]; d = `M${sx} ${sy}L${ex} ${ey}L${hand[0]} ${hand[1]}`; extra = <g><path d={`M${hand[0] - 8} ${hand[1] - 18}h16l-8 9z`} fill={p.glassFill ?? '#F2C14E'} stroke="#F6E9F0" strokeWidth={1.6} strokeLinejoin="round" /><path d={`M${hand[0]} ${hand[1] - 9}v9`} stroke="#F6E9F0" strokeWidth={1.6} /></g>; break; }
      case 'sign': { const ex = sx + side * 13; const ey = sy + A * 0.5; hand = [cx + side * 9 + dir * 8, sy - (side > 0 ? 6 : -4)]; d = `M${sx} ${sy}L${ex} ${ey}L${hand[0]} ${hand[1]}`; extra = <path d={`M${hand[0]} ${hand[1]}l${side * 2} -7M${hand[0]} ${hand[1]}l${side * 6} -5`} stroke={p.skin} strokeWidth={3} strokeLinecap="round" />; break; }
      case 'cane': { hand = [sx + side * 14, sy + A * 0.9]; d = `M${sx} ${sy}L${hand[0]} ${hand[1]}`; extra = <path d={`M${hand[0]} ${hand[1]}L${hand[0] + side * 6} ${p.ground}M${hand[0] - side * 6} ${hand[1] - 1}h${side * 8}`} stroke="#7B5A3C" strokeWidth={4} strokeLinecap="round" />; break; }
      // Both hands meet in front of the lap on a game controller (drawn once, on the right hand).
      case 'pad': { const ex = sx + side * 6; const ey = sy + A * 0.6; hand = [cx + dir * 14 + side * 7, sy + A * 0.55]; d = `M${sx} ${sy}L${ex} ${ey}L${hand[0]} ${hand[1]}`; if (side === 1) extra = <g><rect x={cx + dir * 14 - 13} y={hand[1] - 6} width={26} height={12} rx={6} fill="#2A2740" /><circle cx={cx + dir * 14 - 6} cy={hand[1]} r={2} fill="#12A99B" /><circle cx={cx + dir * 14 + 6} cy={hand[1]} r={2} fill="#F2C14E" /></g>; break; }
      // Arm thrown up in celebration, controller in hand.
      case 'cheer': { const ex = sx + side * 16; const ey = sy - A * 0.15; hand = [sx + side * 10, sy - A * 0.85]; d = `M${sx} ${sy}L${ex} ${ey}L${hand[0]} ${hand[1]}`; extra = <g><rect x={hand[0] - 11} y={hand[1] - 15} width={22} height={11} rx={5.5} fill="#2A2740" /><circle cx={hand[0] - 5} cy={hand[1] - 9.5} r={1.8} fill="#12A99B" /><circle cx={hand[0] + 5} cy={hand[1] - 9.5} r={1.8} fill="#F2C14E" /></g>; break; }
      case 'hold': case 'reach': { hand = p.handTo ?? [sx + side * 20, sy + A * 0.7]; const ex = (sx + hand[0]) / 2 + side * 2; const ey = Math.max(sy, hand[1]) + 6; d = `M${sx} ${sy}Q${ex} ${ey} ${hand[0]} ${hand[1]}`; break; }
    }
    return <g key={key}><path d={d} stroke={p.top} strokeWidth={10} {...limb} strokeLinejoin="round" /><circle cx={hand[0]} cy={hand[1]} r={5} fill={p.skin} />{extra}</g>;
  };
  // Back arm behind the torso would need z-order; both arms are drawn in front for clarity.
  parts.push(arm(-1, p.left ?? 'down', 'al'));
  parts.push(arm(1, p.right ?? 'down', 'ar'));

  // Head.
  parts.push(<circle key="head" cx={cx} cy={cy} r={r} fill={p.skin} />);
  parts.push(<Face key="face" cx={cx} cy={cy} r={r} dir={dir} glasses={p.glasses} beard={p.beard} hairColor={p.hairColor} hearingAid={p.hearingAid} laugh={p.laugh} />);
  parts.push(<HairFront key="hf" cx={cx} cy={cy} r={r} hair={p.hair} color={p.hairColor} dir={dir} />);
  return <g>{parts}</g>;
}

function Dog({ x, ground, dir = 1 }: { x: number; ground: number; dir?: 1 | -1 }) {
  const c = '#C8964E';
  return (
    <g>
      <ellipse cx={x} cy={ground - 24} rx={22} ry={11} fill={c} />
      <g stroke={c} strokeWidth={6} strokeLinecap="round"><path d={`M${x - 14} ${ground - 18}V${ground - 2}`} /><path d={`M${x - 6} ${ground - 18}V${ground - 2}`} /><path d={`M${x + 8} ${ground - 18}V${ground - 2}`} /><path d={`M${x + 15} ${ground - 18}V${ground - 2}`} /></g>
      <path d={`M${x - dir * 20} ${ground - 28}q${-dir * 10} -10 ${-dir * 14} -2`} stroke={c} strokeWidth={5} fill="none" strokeLinecap="round" />
      <circle cx={x + dir * 24} cy={ground - 36} r={10} fill={c} />
      <ellipse cx={x + dir * 33} cy={ground - 33} rx={6} ry={4.5} fill={c} />
      <path d={`M${x + dir * 20} ${ground - 44}q${-dir * 6} 4 ${-dir * 3} 13`} stroke="#A87634" strokeWidth={6} fill="none" strokeLinecap="round" />
      <circle cx={x + dir * 27} cy={ground - 38} r={1.6} fill={INK} /><circle cx={x + dir * 38} cy={ground - 34} r={2} fill={INK} />
      {/* Guide harness. */}
      <path d={`M${x - 4} ${ground - 34}V${ground - 14}M${x + 8} ${ground - 34}V${ground - 14}`} stroke="#E8DCC8" strokeWidth={3} />
      <path d={`M${x + 2} ${ground - 34}L${x - dir * 2} ${ground - 58}h${-dir * 16}`} stroke="#3B4652" strokeWidth={3} fill="none" strokeLinejoin="round" />
    </g>
  );
}

function Lights({ w, y, colors }: { w: number; y: number; colors: string[] }) {
  const n = 11;
  return (
    <g>
      <path d={`M0 ${y}Q${w / 2} ${y + 46} ${w} ${y}`} stroke="#6B6470" strokeWidth={1.5} fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n; const bx = t * w; const by = y + 4 * 46 * t * (1 - t) / 2 * 2 * 0.5 + 4;
        return <ellipse key={i} cx={bx} cy={by + 5} rx={4.5} ry={6.5} fill={colors[i % colors.length]} />;
      })}
    </g>
  );
}

/** HFriends: friends at a café, with a range of disabilities, laughing and talking. */
export function FriendsScene() {
  const g = 300;
  return (
    <svg className="scene" viewBox="0 0 520 340" role="img" aria-label="Illustration: four friends laughing together at a café. One uses a wheelchair, one walks with a cane, one is signing and wears a hearing aid, and one is blind with a guide dog.">
      <rect x="0" y="0" width="520" height="340" rx="28" fill="var(--accentSoft)" />
      <rect x="36" y="34" width="150" height="120" rx="14" fill="#FFFFFF" opacity=".7" />
      <rect x="206" y="34" width="150" height="120" rx="14" fill="#FFFFFF" opacity=".7" />
      <path d="M111 34v120M281 34v120" stroke="var(--accentSoft)" strokeWidth="6" />
      <Lights w={520} y={14} colors={['#E0B23C', '#F2D27A', '#E0B23C']} />
      <rect x="0" y={g} width="520" height="40" fill="var(--accent)" opacity=".14" />
      {/* Table. */}
      <ellipse cx="236" cy="226" rx="62" ry="10" fill="#8A6A4F" />
      <path d="M236 232V298M216 298h40" stroke="#8A6A4F" strokeWidth="6" strokeLinecap="round" />
      <rect x="222" y="208" width="10" height="14" rx="2" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
      <path d="M250 210l6 12h-12z" fill="#E0B23C" />
      <Person x={150} ground={g} dir={1} pose="wheelchair" skin={SKIN.b} hair="curly" hairColor={HAIR.dark} top="#2F5D8A" pants="#3B3B4F" right="cup" left="down" />
      <Person x={322} ground={g} dir={-1} pose="chair" skin={SKIN.e} hair="short" hairColor={HAIR.auburn} top="#E0B23C" pants="#4B5563" left="sign" right="sign" hearingAid beard />
      <Person x={72} ground={g} dir={1} skin={SKIN.d} hair="short" hairColor={HAIR.grey} top="#C2553D" pants="#334155" glasses="clear" left="down" right="cane" />
      <Person x={430} ground={g} dir={-1} skin={SKIN.a} hair="long" hairColor={HAIR.dark} top="#6A8F5A" pants="#2F3A4A" glasses="dark" left="reach" right="wave" handTo={[412, 242]} />
      <Dog x={392} ground={g} dir={-1} />
    </svg>
  );
}

/** DateALittle: friends at an evening meetup; most are little people, one average-height friend. */
export function MeetupScene() {
  const g = 300;
  return (
    <svg className="scene" viewBox="0 0 520 340" role="img" aria-label="Illustration: friends at an evening meetup under string lights. A couple of little people hold hands, a little person waves hello, and two more friends share drinks and laugh.">
      <defs>
        <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accentSoft)" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient>
      </defs>
      <rect x="0" y="0" width="520" height="340" rx="28" fill="url(#dusk)" />
      <circle cx="448" cy="70" r="30" fill="var(--second)" opacity=".25" />
      <Lights w={520} y={20} colors={['#7A4E8C', '#3E9C8C', '#E9A23B', '#D96C8A']} />
      <path d="M0 300Q130 262 260 280T520 270V340H0Z" fill="var(--second)" opacity=".22" />
      <g transform="translate(-52 -90) scale(1.3)">
      {/* Couple holding hands. */}
      <Person x={70} ground={g} dir={1} little skin={SKIN.f} hair="bob" hairColor={HAIR.blond} top="#D96C8A" pants="#7A4E8C" skirt left="down" right="hold" handTo={[92, 252]} />
      <Person x={114} ground={g} dir={-1} little skin={SKIN.c} hair="short" hairColor={HAIR.dark} top="#3E9C8C" pants="#2F3A4A" left="hold" right="down" handTo={[92, 252]} beard />
      {/* Waving hello. */}
      <Person x={210} ground={g} dir={1} little skin={SKIN.a} hair="bun" hairColor={HAIR.dark} top="#E9A23B" pants="#4B3B5C" left="down" right="wave" />
      {/* Friends with drinks: a little person and an average-height friend. */}
      <Person x={330} ground={g} dir={1} little skin={SKIN.d} hair="curly" hairColor={HAIR.brown} top="#7A4E8C" pants="#334155" glasses="clear" left="down" right="cup" />
      <Person x={410} ground={g} dir={-1} skin={SKIN.b} hair="short" hairColor={HAIR.dark} top="#5B8DB8" pants="#3B3B4F" left="cup" right="down" />
      </g>
    </svg>
  );
}

/** Adult sites (SwingAndScore): couples meeting other couples for drinks on a night out. Social, dressed, never suggestive. */
export function EveningScene() {
  const g = 304;
  const towers = [[0, 150, 46], [50, 120, 38], [92, 168, 30], [126, 104, 44], [174, 140, 34], [212, 92, 40], [256, 130, 28], [288, 112, 46], [338, 154, 32], [374, 98, 42], [420, 136, 36], [460, 116, 60]];
  return (
    <svg className="scene" viewBox="0 0 520 340" role="img" aria-label="Illustration: three couples, each a man and a woman, meeting for drinks on a night out in the city. They chat, hold hands and raise their glasses.">
      <defs>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B1020" /><stop offset="1" stopColor="color-mix(in srgb, var(--accent) 45%, #1B1020)" /></linearGradient>
        <clipPath id="night-clip"><rect x="0" y="0" width="520" height="340" rx="28" /></clipPath>
      </defs>
      <g clipPath="url(#night-clip)">
        <rect x="0" y="0" width="520" height="340" fill="url(#night)" />
        {[[40, 30], [120, 54], [190, 22], [300, 44], [350, 18], [250, 70], [80, 84]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="#F6E9F0" opacity=".7" />)}
        <circle cx="440" cy="52" r="24" fill="var(--second)" />
        <circle cx="451" cy="44" r="21" fill="#1B1020" />
        <g fill="#2B1830">{towers.map(([x, top, w]) => <rect key={x} x={x} y={top} width={w} height={340 - top} />)}</g>
        <g fill="var(--second)" opacity=".4">
          {towers.flatMap(([x, top, w]) => [0, 1].map((r) => <rect key={`${x}-${r}`} x={x + 8 + (r % 2) * (w - 24)} y={top + 14 + r * 24} width="6" height="8" />))}
        </g>
        <Lights w={520} y={10} colors={['#F2C14E', '#E7A0C0', '#F2C14E']} />
        <rect x="0" y={g} width="520" height="40" fill="#120B16" opacity=".7" />
        {/* High table between the first two couples. */}
        <ellipse cx="190" cy="222" rx="30" ry="6" fill="#4A3048" />
        <path d="M190 226V302M176 302h28" stroke="#4A3048" strokeWidth="5" strokeLinecap="round" />
        {/* A couple holding hands. */}
        <Person x={60} ground={g} dir={1} skin={SKIN.e} hair="long" hairColor={HAIR.auburn} top="#C23B7D" pants="#2B2233" skirt left="glass" right="hold" handTo={[84, 250]} glassFill="#E7A0C0" />
        <Person x={108} ground={g} dir={1} skin={SKIN.c} hair="short" hairColor={HAIR.dark} top="#3E5C8A" pants="#22202B" left="hold" right="glass" handTo={[84, 250]} beard />
        {/* Another couple, greeting them. */}
        <Person x={272} ground={g} dir={-1} skin={SKIN.d} hair="bob" hairColor={HAIR.blond} top="#D89A2B" pants="#22202B" skirt left="glass" right="hold" handTo={[296, 250]} />
        <Person x={320} ground={g} dir={-1} skin={SKIN.a} hair="bald" hairColor={HAIR.dark} top="#5E8C7A" pants="#2B2233" glasses="clear" left="hold" right="wave" handTo={[296, 250]} beard />
        {/* A third couple, arriving. */}
        <Person x={410} ground={g} dir={-1} skin={SKIN.b} hair="short" hairColor={HAIR.dark} top="#8E5BB5" pants="#22202B" left="glass" right="hold" handTo={[434, 250]} />
        <Person x={458} ground={g} dir={-1} skin={SKIN.f} hair="long" hairColor={HAIR.brown} top="#D9566E" pants="#2B2233" skirt left="hold" right="down" handTo={[434, 250]} />
      </g>
    </svg>
  );
}

/** Player2Dating: friends on game night. A couple on the couch celebrating a co-op win (one cheering, one laughing),
 * a friend dancing in a VR headset, confetti and pixel hearts. The game on the TV is original pixel art and words,
 * never a real game, character or logo. */
export function ArcadeScene() {
  const g = 304;
  const px = (key: string, x: number, y: number, rows: string[], fill: string, size = 4) => <g key={key} fill={fill}>{rows.flatMap((row, r) => [...row].map((c, i) => c === '#' ? <rect key={`${r}-${i}`} x={x + i * size} y={y + r * size} width={size} height={size} /> : null))}</g>;
  const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  const star = ['..#..', '.###.', '#####', '.###.', '.#.#.'];
  const confetti: [number, number, string, number][] = [[214, 44, '#F2C14E', 20], [246, 70, '#E8668B', -30], [270, 34, '#5EE6D6', 45], [300, 58, '#F2C14E', -10], [186, 84, '#5EE6D6', 60], [236, 22, '#E8668B', 15], [162, 52, '#F2C14E', -40], [284, 92, '#E8668B', 30]];
  return (
    <svg className="scene" viewBox="0 0 520 340" role="img" aria-label="Illustration: friends on game night. A couple on the couch celebrate a co-op win, one cheering with a controller in the air and the other laughing, while a friend dances in a VR headset. Confetti and pixel hearts fill the room and the TV says Co-op win.">
      <defs>
        <linearGradient id="room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#221C4A" /><stop offset="1" stopColor="color-mix(in srgb, var(--accent) 55%, #221C4A)" /></linearGradient>
        <radialGradient id="glow" cx="0.78" cy="0.3" r="0.6"><stop offset="0" stopColor="#5EE6D6" stopOpacity=".4" /><stop offset="1" stopColor="#5EE6D6" stopOpacity="0" /></radialGradient>
        <clipPath id="room-clip"><rect x="0" y="0" width="520" height="340" rx="28" /></clipPath>
      </defs>
      <g clipPath="url(#room-clip)">
        <rect x="0" y="0" width="520" height="340" fill="url(#room)" />
        <rect x="0" y="0" width="520" height="340" fill="url(#glow)" />
        {/* String lights. */}
        <Lights w={520} y={6} colors={['#F2C14E', '#E8668B', '#5EE6D6']} />
        {/* TV showing an original co-op win screen. */}
        <rect x="336" y="44" width="160" height="104" rx="12" fill="#0E0B22" stroke="#3A3170" strokeWidth="5" />
        <rect x="346" y="54" width="140" height="84" rx="6" fill="#18123D" />
        {px('h1', 358, 66, heart, '#E8668B')}
        {px('st', 406, 66, star, '#F2C14E')}
        {px('h2', 446, 66, heart, '#5EE6D6')}
        <text x="416" y="120" textAnchor="middle" fill="#F2C14E" fontFamily="ui-monospace, Menlo, monospace" fontSize="15" fontWeight="800" letterSpacing="1.5">CO-OP WIN!</text>
        <rect x="372" y="148" width="88" height="8" rx="4" fill="#3A3170" />
        {/* Confetti bursting out of the screen, and pixel hearts floating up. */}
        {confetti.map(([x, y, c, rot]) => <rect key={`${x}-${y}`} x={x} y={y} width="9" height="4" rx="1.5" fill={c} transform={`rotate(${rot} ${x + 4} ${y + 2})`} />)}
        {px('f1', 210, 118, heart, '#E8668B', 3)}
        {px('f2', 128, 96, heart, '#5EE6D6', 2.5)}
        <rect x="0" y={g} width="520" height="40" fill="#120E2A" opacity=".75" />
        {/* The couple, drawn larger: couch, then the two of them. */}
        <g transform="translate(-30 -92) scale(1.3)">
          <rect x="26" y="200" width="226" height="76" rx="22" fill="#4A3B9E" />
          <rect x="14" y="240" width="40" height="64" rx="16" fill="#5A4AB5" />
          <rect x="226" y="240" width="40" height="64" rx="16" fill="#5A4AB5" />
          <rect x="40" y="262" width="200" height="34" rx="12" fill="#5A4AB5" />
          <Person x={96} ground={g} dir={1} pose="couch" skin={SKIN.c} hair="long" hairColor={HAIR.dark} top="#E8668B" pants="#2F2A55" left="down" right="cheer" laugh />
          <Person x={192} ground={g} dir={-1} pose="couch" skin={SKIN.e} hair="short" hairColor={HAIR.brown} top="#12A99B" pants="#2A2740" left="pad" right="pad" beard laugh />
        </g>
        {/* A friend dancing in a VR headset. */}
        <g>
          <Person x={420} ground={g} dir={-1} skin={SKIN.a} hair="curly" hairColor={HAIR.dark} top="#F2C14E" pants="#2F2A55" left="wave" right="wave" laugh />
          <rect x="403" y="173" width="28" height="12" rx="5" fill="#2A2740" />
          <rect x="406" y="175.5" width="22" height="7" rx="3" fill="#5EE6D6" opacity=".85" />
          <path d="M394 168l-7 -7M392 180h-9M442 168l7 -7M444 180h9" stroke="#F2C14E" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
