import type { ReactNode } from "react";

const landmarks = {
  puzzles: <><path d="M8 45h48L45 21H19z" fill="#6c9589" /><path d="M18 14h10a5 5 0 1 1 8 0h10v10a5 5 0 1 0 0 8v9H36a5 5 0 1 0-8 0H18V31a5 5 0 1 1 0-8z" fill="#f6cb71" stroke="#745740" /></>,
  endgame: <><path d="M3 46 12 18l20 22 18-27 11 33" fill="#749c7b" /><path d="M6 46q13-13 26-5t26 5" fill="#d5b66f" /><path d="M23 35h18l-4-10a7 7 0 1 0-10 0zM21 40h22v-5H21z" fill="#fce8ad" stroke="#765030" /></>,
  playground: <><path d="M7 48h51v-7H7zm25-26v19M12 30l40 6M16 28v8m32-4v8" fill="#d08850" stroke="#794d37" /><path d="M7 25 15 9l8 16m24-1 6-14 7 15" fill="#52926b" /><circle cx="33" cy="15" r="6" fill="#f3bf52" /></>,
  lines: <><path d="M5 46 25 25l12 10 12-18 10 29" fill="#7fa997" /><path d="M16 48V29h5v5h5v-5h5v19m7 0V22h5v5h5v-5h5v26" fill="#cb9367" stroke="#754c3c" /><path d="M16 40h37m-30-2v5m24-12v5" stroke="#754c3c" /></>,
  jumps: <><path d="M4 45q13-8 26-3t29-2m-48 12q14-5 24-2t23-2" fill="none" stroke="#518ea8" strokeWidth="3" /><path d="M12 40q18-20 40 1l-9 5H20z" fill="#e1ae62" /><path d="M24 39h21l-4-10-10 2 7-10-8-7-9 11 2 5 5-1z" fill="#f8e6ab" stroke="#765c48" /><circle cx="30" cy="21" r="1.5" fill="#765c48" /></>,
  royals: <><path d="M7 47V31h17v16m13 0V28h19v19" fill="#dc986f" stroke="#7d584f" /><path d="m5 31 10-12 11 12m9-3 11-13 12 13" fill="#9d5670" /><path d="M23 47V18h18v29z" fill="#f6ce83" stroke="#855c4b" /><path d="m23 18-3-7 8 3 4-7 4 7 8-3-3 7" fill="#d68c42" stroke="#855c4b" /><path d="M29 47v-9a3 3 0 0 1 6 0v9" fill="#8f555f" /></>,
  vision: <><path d="M7 47q11-24 23-19t27 19" fill="#79998d" /><path d="M21 43V31a11 11 0 0 1 22 0v12z" fill="#e8c486" stroke="#705850" /><path d="m30 30 19-17 6 8-21 14z" fill="#765491" stroke="#4d4171" /><circle cx="50" cy="11" r="5" fill="#ead080" /><path d="M25 42h15m-12-5h10M16 17v8m-4-4h8" stroke="#6b5b79" /></>,
  treasure: <><path d="M5 40q7-4 14 0t14 0t14 0t13 0m-48 8q7-4 14 0t14 0t14 0" fill="none" stroke="#4d8caa" strokeWidth="2" /><path d="M13 32h39l-7 10H22z" fill="#ae694d" stroke="#764e3b" /><path d="M32 13v19H17z" fill="#e5a84e" stroke="#765a44" /><path d="M35 17v15h13z" fill="#f9de9d" stroke="#765a44" /><circle cx="48" cy="11" r="4" fill="#e7b248" /></>,
  guardian: <><path d="M6 45 14 29h-4l8-15 9 15h-4l8 16m5 0 7-17h-4l8-17 9 17h-4l7 17" fill="#4d886c" /><path d="M22 23q10 3 20 0v10q0 11-10 16-10-5-10-16z" fill="#e4bd70" stroke="#5b5948" /><path d="m28 35 3 4 6-9" fill="none" stroke="#477565" strokeWidth="3" /></>,
  rescue: <><path d="M8 45 18 31l9 7 11-16 18 23" fill="#83a6a0" /><path d="M24 46V20h16v26m-19-26h22l-11-9z" fill="#dd9a71" stroke="#7e5146" /><path d="M32 12V4l12 4-12 3m-3 21v-6h6v6z" fill="#9e5863" stroke="#7e5146" /><path d="M11 45q13-9 24-3t18-1" fill="none" stroke="#f4dc9d" strokeWidth="3" /></>,
  patterns: <><path d="m10 22 22-13 22 13-22 13z" fill="#d59562" stroke="#735041" /><path d="M15 25v18h34V25L32 35z" fill="#f1cf94" stroke="#735041" /><path d="M23 33h6v6h-6zm12 0h6v6h-6zm-6 6h6v5h-6z" fill="#577c78" /><path d="m28 21 4-4 4 4-4 4z" fill="#ffe5aa" /></>,
  tactics: <><path d="m5 46 20-30 6 10 10-16 19 36" fill="#776e92" /><path d="m17 28 8-12 6 10-4 1-3-3-3 5m13-8 7-11 8 15-6-4-4 3z" fill="#f5e8cd" /><path d="M40 43V30l10 4-10 3" fill="#cf755c" stroke="#69535e" /></>,
  thinking: <><path d="M5 45q9-4 18 0t18 0t18 0m-48 6q12-4 24 0t21-1" fill="none" stroke="#518ea8" strokeWidth="2" /><path d="M11 40q20-16 42 0l-10 7H22z" fill="#e1ae62" /><path d="M24 37V23a8 8 0 0 1 16 0v14zm-3-1h22v5H21z" fill="#f9de9d" stroke="#765c48" /><path d="M32 13V6m-10 9-5-5m25 5 5-5" fill="none" stroke="#b37e4b" /></>,
  strategy: <><path d="M8 47V29h12v18m24 0V29h12v18" fill="#9daea0" stroke="#53675f" /><path d="M20 47V19h5v5h5v-5h5v5h5v-5h4v28z" fill="#d6b883" stroke="#6b5543" /><path d="M27 47v-9a5 5 0 0 1 10 0v9m-5-27V7" fill="#776e92" stroke="#61506d" /><path d="m32 7 11 4-11 5z" fill="#a4576d" /></>,
  opening: <><path d="M8 45h48l-8-16H16z" fill="#dca970" stroke="#75543e" /><path d="M20 45h12v-8H24zm12-8h8l4 8H32zm-8 0h8v-8h-4zm16 0h12l-4-8H36z" fill="#f7e3a9" /><path d="M23 30v-5l4-8h10l4 8v5z" fill="#f5cc84" stroke="#75543e" /><circle cx="32" cy="12" r="6" fill="#f5cc84" stroke="#75543e" /></>,
  garden: <><path d="M12 46V25q20-25 40 0v21M9 29h46M18 45V28m28 17V28" fill="none" stroke="#6e7351" strokeWidth="3" /><path d="M7 44q1-12 11-11-1 10-11 11m38-2q3-13 12-10 1 9-12 10" fill="#63966d" /><path d="M32 24V10" stroke="#537d5d" /><path d="M32 16c-15-5-7-16 0-8 7-8 15 3 0 8" fill="#d67c8c" /><circle cx="32" cy="11" r="3" fill="#f6d46e" /></>,
  paths: <><path d="M4 40q21-11 32-2t23-2v12q-14 8-28 0T4 51z" fill="#82afbd" /><path d="M17 43q12-19 29 0" fill="none" stroke="#9c674b" strokeWidth="4" /><path d="M22 39v9m18-9v9" stroke="#794e3c" /><path d="M31 27a5 5 0 1 0-1 0l-4 8h11z" fill="#f6d794" stroke="#7a5c46" /></>,
} satisfies Record<string, ReactNode>;

export type LandmarkId = keyof typeof landmarks;

export function hasLandmark(id: string): id is LandmarkId {
  return Object.hasOwn(landmarks, id);
}

export function Landmark({ id }: { id: LandmarkId }) {
  return <svg viewBox="0 0 64 56" aria-hidden="true" focusable="false" strokeWidth="1.4" strokeLinejoin="round">
    <ellipse cx="32" cy="46" rx="28" ry="7" fill="#60896d" opacity=".22" />
    {landmarks[id]}
  </svg>;
}

const palettes: Record<LandmarkId, readonly [string, string, string, string]> = {
  puzzles: ["#b7d5d0", "#8eb7ad", "#a8c7aa", "#d2d7a4"],
  playground: ["#c6d9a8", "#a8c68e", "#bbcf93", "#cbd7a3"],
  lines: ["#c7cdbc", "#9eb3a4", "#b3c1a8", "#c7c9a1"],
  jumps: ["#b2d3cb", "#8db9bd", "#a5c9ad", "#cad7aa"],
  royals: ["#e6c6b4", "#d9b6aa", "#d7c49f", "#e7d4a9"],
  vision: ["#d0c8de", "#b4aecb", "#bbbeca", "#d0ced0"],
  treasure: ["#edd3a0", "#dcc08c", "#e3cda0", "#e8dbae"],
  guardian: ["#b8cdb7", "#90ad98", "#a7bd9e", "#c0cda0"],
  rescue: ["#d6ceba", "#b3b3af", "#c3bdab", "#d2c8a9"],
  patterns: ["#e0c3a9", "#c9ab91", "#d7bf96", "#e1cba5"],
  tactics: ["#cdc5db", "#aeadc5", "#c2bfd0", "#d4cdd1"],
  thinking: ["#bfdbdf", "#95bac1", "#b8cdb5", "#d4d7a4"],
  strategy: ["#dccfba", "#afb5a8", "#c6cea6", "#d6d3ad"],
  opening: ["#ecd7ad", "#c2cba0", "#dbd49e", "#d9c6a4"],
  endgame: ["#c5dece", "#9abfa7", "#abc693", "#d9d49b"],
  garden: ["#d1d9a2", "#afc18f", "#c4cc97", "#d7d6a5"],
  paths: ["#c3d6c1", "#abc2ad", "#bbccaa", "#ced5a8"],
};

type Point = readonly [number, number];

export function trailSegment([fromX, fromY]: Point, [x, y]: Point) {
  const bendX = (fromX + x) / 2 + (x === fromX ? (x < 300 ? -42 : 42) : 0);
  const bendY = (fromY + y) / 2 + (y === fromY ? (y < 110 ? 29 : -29) : 0);
  return {
    path: `M${fromX} ${fromY} Q${bendX} ${bendY} ${x} ${y}`,
    midX: (fromX + 2 * bendX + x) / 4, midY: (fromY + 2 * bendY + y) / 4,
    vertical: x === fromX,
  };
}

const habitats: Partial<Record<LandmarkId, ReactNode>> = {
  playground: <path d="M0 101q57-28 110 0l32 17-67-9L0 135zm414 50 29-11 27 7-24 11 32 8-29 12-30-14z" fill="#dce6aa" />,
  lines: <path d="M0 105l132-63-16 22L0 118zm423 33 177-65v14l-181 65z" fill="#e8d3a7" />,
  jumps: <path d="M0 125q80-37 168 5t160 9 272-47v31q-200 23-274 49t-175-12T0 164z" fill="#88b8c5" />,
  royals: <path d="M0 112V76l29-18 26 18v28l26-19 22 14v12zM466 153v-34l28-18 20 14v16l28-24 26 16v30z" fill="#b88282" />,
  vision: <path d="m34 25 3 11 11 3-11 3-3 11-3-11-11-3 11-3zm204 1 2 7 7 2-7 2-2 7-2-7-7-2 7-2zm280 97 3 10 10 3-10 3-3 10-3-10-10-3 10-3z" fill="#fff2c2" />,
  treasure: <path d="M0 159q132-58 235-3t225-4 140-14v45q-67-5-146 15t-242-9T0 204z" fill="#80afba" />,
  guardian: <path d="M0 127V40l15 16 11-20 14 34 20-25 26 57zm505 39 24-56 16 19 16-45 12 28 21-44 6 14v84z" fill="#628a72" />,
  rescue: <path d="M0 145 36 77l44 50 44-24 38 40zm409 12 62-63 31 34 39-67 59 90z" fill="#909d9b" />,
};

export function TrailScenery({ id, points, crossings, travelled }: {
  id: LandmarkId; points: readonly Point[]; crossings: readonly boolean[]; travelled: number;
}) {
  const [horizon, hill, meadow, foreground] = palettes[id];
  const segments = points.slice(1).map((to, i) => trailSegment(points[i], to));
  return <svg viewBox="0 0 600 220" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M0 64Q80 13 171 38t137 2q107-55 198 6l94-9v183H0z" fill={horizon} />
    <path d="M0 97q106-62 206-11T384 72q98-67 216 27v121H0z" fill={hill} />
    <path d="M0 137q122-45 227-13t211-5q66-20 162 25v76H0z" fill={meadow} />
    <path d="M0 184q82-39 180-15t239-10q88-20 181 33v28H0z" fill={foreground} />
    <g fill="#f6e8ac"><circle cx="493" cy="27" r="16" /><path d="M54 31q9-9 20-1 11-7 21 1zm277-15q9-7 19 0z" /></g>
    {habitats[id]}
    <g transform="translate(5 8) scale(.95)" strokeLinejoin="round">{landmarks[id]}</g>
    <g transform="translate(534 162) scale(.85)" strokeLinejoin="round">{landmarks[id]}</g>
    <g fill="#638e71"><path d="m24 115 10-19 10 19zm530 57 16-32 16 32zM273 191l10-17 10 17zm134-83 8-15 8 15z" /></g>
    {segments.filter((_, i) => crossings[i + 1]).map(({ midX, midY, vertical }) =>
      <path key={`${midX}:${midY}`} transform={`translate(${midX} ${midY})${vertical ? " rotate(90)" : ""}`}
        d="M-13-27q13 6 10 16t15 16l2 19q-17-1-20-16t-12-16z" fill="#7baab4" />)}
    {segments.map(({ path }, i) => <g key={path} data-testid="map-route-segment" fill="none" strokeLinecap="round">
      <path d={path} stroke="#715b41" strokeWidth="17" vectorEffect="non-scaling-stroke" />
      <path d={path} stroke={i < travelled ? "#e2b771" : "#fff0c0"} strokeWidth="13" vectorEffect="non-scaling-stroke" />
      <path d={path} stroke="#8d6540" strokeWidth="2" strokeDasharray={i < travelled ? undefined : "2 7"} vectorEffect="non-scaling-stroke" />
    </g>)}
    {segments.filter((_, i) => crossings[i + 1]).map(({ midX, midY, vertical }) =>
      <g key={`${midX}:${midY}`} transform={`translate(${midX} ${midY})${vertical ? " rotate(90)" : ""}`}>
        <path d="M-18-8h36V8h-36z" fill="#ba825e" stroke="#704e3b" strokeWidth="2" />
        <path d="M-11-7V7m7-14V7m8-14V7m7-14V7" stroke="#f0c992" strokeWidth="2" />
      </g>)}
  </svg>;
}

export function TrailKeep({ towers, pennant }: { towers: number; pennant: boolean }) {
  return <svg viewBox="0 0 96 60" role="img" aria-label={`Your castle: ${towers} earned trail ${towers === 1 ? "tower" : "towers"}${pennant ? " and a golden pennant" : ""}`} focusable="false">
    <ellipse cx="48" cy="51" rx="44" ry="8" fill="#4f775a" opacity=".35" />
    <path d="M27 51V28h7v5h7V24h14v9h7v-5h7v23z" fill="#e2c18a" stroke="#654c3b" strokeWidth="2" />
    {Array.from({ length: towers }, (_, i) => <path key={i} transform={`translate(${9 + i * 12} ${i === 2 || i === 3 ? 0 : 7})`}
      d="M0 47V26h4v4h4v-4h4v21z" fill="#f2d79b" stroke="#654c3b" strokeWidth="1.5" />)}
    <path d="M44 51v-9a4 4 0 0 1 8 0v9z" fill="#76513a" />
    {pennant && <path d="M48 24V5q11-3 21 2l-4 4 4 5q-10-5-21-2" fill="#f6b74a" stroke="#805324" strokeWidth="2" />}
  </svg>;
}

export function TrailBloom() {
  return <svg viewBox="0 0 30 28" aria-hidden="true" focusable="false">
    <path d="M8 26V9m0 14c-6 1-6-6-6-6 5-1 7 3 6 6m0 1c6 0 7-5 7-5-5-1-8 2-7 5" fill="#467953" stroke="#467953" />
    <path d="M8 7c-5-7-10 2-4 4-2 6 8 6 8 0 6-3 0-10-4-4" fill="#ad546d" /><circle cx="8" cy="10" r="2" fill="#ffe496" />
    <path d="M19 11h7l-1 10h-5z" fill="#ffda75" stroke="#6e503d" /><path d="m18 11 4-5 5 5m-8 10h8m-5 0v5" fill="none" stroke="#6e503d" strokeWidth="1.5" />
  </svg>;
}
