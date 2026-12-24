import React from 'react';
import { pieceLabel } from '../rules';

interface Props {
  type: string;
  camp: 'red' | 'black';
  size: number;
  selected?: boolean;
  lastMove?: boolean;
  check?: boolean;
  onClick?: () => void;
}

/** 传统木质棋子：木纹底盘 + 内圈 + 阴刻文字 */
export default function PieceGlyph({ type, camp, size, selected, lastMove, check, onClick }: Props) {
  const label = pieceLabel(type as any, camp);
  const isRed = camp === 'red';
  const r = size / 2;
  const uid = `${camp}-${type}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default', overflow: 'visible' }}
    >
      <defs>
        <radialGradient id={`wood-${uid}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fbf1d8" />
          <stop offset="55%" stopColor="#f0dfb8" />
          <stop offset="100%" stopColor="#d9c08c" />
        </radialGradient>
        <filter id={`shadow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#000" floodOpacity="0.35" />
        </filter>
      </defs>

      {lastMove && (
        <circle cx={r} cy={r} r={r - 1} fill="none" stroke="#2f9e44" strokeWidth="2" opacity="0.85" />
      )}
      {selected && (
        <circle cx={r} cy={r} r={r - 1} fill="none" stroke="#f08c00" strokeWidth="2.5" />
      )}
      {check && (
        <>
          <circle cx={r} cy={r} r={r - 1} fill="none" stroke="#e03131" strokeWidth="3" />
          <circle cx={r} cy={r} r={r + 2} fill="none" stroke="#e03131" strokeWidth="1.4" opacity="0.6">
            <animate attributeName="r" values={`${r + 1};${r + 6};${r + 1}`} dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.7;0;0.7" dur="1.6s" repeatCount="indefinite" />
          </circle>
        </>
      )}

      <g filter={`url(#shadow-${uid})`}>
        <circle cx={r} cy={r} r={r - 3} fill={`url(#wood-${uid})`} stroke="#8a6a3a" strokeWidth="1.2" />
        <circle cx={r} cy={r} r={r - 6.5} fill="none" stroke={isRed ? '#a8321f' : '#2f2f2f'} strokeWidth="1" opacity="0.75" />
      </g>

      <text
        x={r}
        y={r}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={size * 0.5}
        fontFamily="'STKaiti','KaiTi','SimSun','宋体',serif"
        fontWeight="700"
        fill={isRed ? '#b3271b' : '#1d1d1d'}
        stroke={isRed ? '#7d1a10' : '#000'}
        strokeWidth="0.35"
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {label}
      </text>
    </svg>
  );
}
