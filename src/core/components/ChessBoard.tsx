import React, { useEffect, useState, useMemo } from 'react';
import { Pos } from '../types';
import { applyMove, isInCheck, isLegalMove, legalTargets } from '../rules';
import { playMoveSound, playCaptureSound, playCheckSound } from '../sound';
import PieceGlyph from './PieceGlyph';

interface Game {
  pieces: any[];
  moves: any[];
  currentStep: number;
  totalSteps: number;
  totalRounds: number;
  currentPlayer: 'red' | 'black';
  selected: Pos | null;
  setSelected: (p: Pos | null) => void;
  makeMove: (from: Pos, to: Pos) => boolean;
  checkedCamp: 'red' | 'black' | null;
  round: number;
  status: { result: 'red_win' | 'black_win' | 'draw' | null; reason: string };
}

const MARK_POSITIONS = [
  { x: 1, y: 2 }, { x: 7, y: 2 }, { x: 1, y: 7 }, { x: 7, y: 7 },
  { x: 0, y: 3 }, { x: 2, y: 3 }, { x: 4, y: 3 }, { x: 6, y: 3 }, { x: 8, y: 3 },
  { x: 0, y: 6 }, { x: 2, y: 6 }, { x: 4, y: 6 }, { x: 6, y: 6 }, { x: 8, y: 6 },
];

/** 红方底边纵线号（自右向左 一~九） */
const RED_FILES = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** 黑方顶边纵线号（自左向右 1~9） */
const BLACK_FILES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** 缩放百分比范围与步进 */
const ZOOM_MIN = 50;
const ZOOM_MAX = 200;
const ZOOM_STEP = 10;

const ZOOM_BTN: React.CSSProperties = {
  width: 22, height: 22, padding: 0, cursor: 'pointer',
  border: '1px solid #d9c9a3', borderRadius: 4, background: '#fff',
  fontSize: 14, lineHeight: '18px', color: '#5a4326'
};

export default function ChessBoard({ game }: { game: Game }) {
  const { pieces, moves, currentStep, totalSteps, totalRounds, currentPlayer, selected, setSelected, makeMove, checkedCamp, round, status } = game;
  /** 缩放百分比：100 表示基准大小 */
  const [zoom, setZoom] = useState(100);
  const scale = zoom / 100;
  const changeZoom = (delta: number) =>
    setZoom(z => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + delta)));

  const cellW = 52 * scale;
  const cellH = 54 * scale;
  /** 横向与纵向留白分开：纵向加高，避免上下两侧的纵线号贴边 */
  const padX = 44 * scale;
  const padY = 64 * scale;
  const boardW = padX * 2 + 8 * cellW;
  const boardH = padY * 2 + 9 * cellH;
  const pieceSize = 42 * scale;
  /** 纵线号相对首末线的偏移，需大于棋子半径以免遮挡 */
  const fileOffset = 40 * scale;

  const lastMove = currentStep > 0 ? moves[currentStep - 1] : undefined;

  /** 将军提示：出现将军时在棋盘中间短暂展示「将军」印章 */
  const [checkFlash, setCheckFlash] = useState(false);
  useEffect(() => {
    if (!checkedCamp) return;
    setCheckFlash(true);
    const timer = window.setTimeout(() => setCheckFlash(false), 1800);
    return () => window.clearTimeout(timer);
  }, [checkedCamp, currentStep]);


  const selectedPiece = useMemo(
    () => (selected ? pieces.find((p: any) => p.pos.x === selected.x && p.pos.y === selected.y) : undefined),
    [pieces, selected]
  );

  /** 选中棋子后可到达的目标点 */
  const targets = useMemo(() => {
    if (!selectedPiece || selectedPiece.camp !== currentPlayer) return [];
    return legalTargets(pieces, selectedPiece);
  }, [pieces, selectedPiece, currentPlayer]);

  const captureSet = useMemo(() => {
    const set = new Set<string>();
    for (const t of targets) {
      if (pieces.some(p => p.pos.x === t.x && p.pos.y === t.y)) set.add(`${t.x},${t.y}`);
    }
    return set;
  }, [targets, pieces]);

  const handleClick = (x: number, y: number) => {
    const pos: Pos = { x, y };
    const piece = pieces.find((p: any) => p.pos.x === x && p.pos.y === y);

    if (selected) {
      // 再次点击同一棋子 → 取消选中
      if (selected.x === x && selected.y === y) {
        setSelected(null);
        return;
      }
      const fromPiece = pieces.find((p: any) => p.pos.x === selected.x && p.pos.y === selected.y);
      // 先同步校验合法性再落子：makeMove 内部依赖 setState 更新，返回值不可靠
      if (fromPiece && fromPiece.camp === currentPlayer && isLegalMove(pieces, fromPiece, pos)) {
        const captured = !!piece;
        // 在落子前的局面上模拟一步，判断是否形成将军
        const next = applyMove(pieces, fromPiece, pos);
        const opponent = fromPiece.camp === 'red' ? 'black' : 'red';
        const givesCheck = isInCheck(next, opponent);
        makeMove(selected, pos);
        if (captured) playCaptureSound();
        if (givesCheck) playCheckSound(captured ? 0.12 : 0);
        else if (!captured) playMoveSound();
        return;
      }
      // 点击己方其他棋子 → 改选该子；点击非法目标 → 保持选中
      if (piece && piece.camp === currentPlayer) setSelected(pos);
      return;
    }
    if (piece && piece.camp === currentPlayer) setSelected(pos);
  };

  return (
    <div style={{ width: boardW }}>
      {/* 工具栏：单行展示下棋信息 + 百分比缩放 */}
      <div style={{
        marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8,
        width: '100%', height: 28, fontSize: 12.5, whiteSpace: 'nowrap', minWidth: 0
      }}>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          当前：<b style={{ color: currentPlayer === 'red' ? '#b3271b' : '#1d1d1d' }}>
            {currentPlayer === 'red' ? '红方' : '黑方'}
          </b>
        </span>
        <span style={{
          padding: '2px 8px', borderRadius: 12, background: '#f3e8d0',
          border: '1px solid #d9c9a3', fontSize: 12, flexShrink: 1, minWidth: 0,
          overflow: 'hidden', textOverflow: 'ellipsis'
        }}>
          第 <b>{round}</b> 回合
          {totalRounds > round && <span style={{ color: '#8a7a5a' }}> / 共 {totalRounds}</span>}
        </span>
        <span style={{ flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          第 <b style={{ color: currentStep < totalSteps ? '#b3271b' : '#666' }}>{currentStep}</b> 手
          <span style={{ color: '#999' }}> / 共 {totalSteps} 手</span>
        </span>

        {status.result ? (
          <span style={{
            padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700, color: '#fff',
            flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
            background: status.result === 'draw'
              ? 'linear-gradient(90deg,#868e96,#adb5bd)'
              : status.result === 'red_win'
                ? 'linear-gradient(90deg,#c92a2a,#e8590c)'
                : 'linear-gradient(90deg,#212529,#495057)'
          }}>
            {status.result === 'draw' ? '和棋' : status.result === 'red_win' ? '红方胜' : '黑方胜'}
            <span style={{ fontWeight: 400, marginLeft: 4, opacity: 0.9 }}>（{status.reason}）</span>
          </span>
        ) : checkedCamp ? (
          <span style={{
            padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700,
            color: '#fff', background: 'linear-gradient(90deg,#e03131,#f76707)',
            flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis'
          }}>
            ⚠ {checkedCamp === 'red' ? '红方' : '黑方'}被将军
          </span>
        ) : null}

        {/* 缩放控件：− 百分比 + ，点击百分比复位 100% */}
        <span style={{
          marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0
        }}>
          <button
            onClick={() => changeZoom(-ZOOM_STEP)}
            disabled={zoom <= ZOOM_MIN}
            title="缩小棋盘"
            style={{ ...ZOOM_BTN, opacity: zoom <= ZOOM_MIN ? 0.4 : 1 }}
          >
            −
          </button>
          <span
            onClick={() => setZoom(100)}
            title="点击恢复 100%"
            style={{
              minWidth: 42, textAlign: 'center', cursor: 'pointer',
              fontVariantNumeric: 'tabular-nums', fontSize: 12.5, color: '#5a4326'
            }}
          >
            {zoom}%
          </span>
          <button
            onClick={() => changeZoom(ZOOM_STEP)}
            disabled={zoom >= ZOOM_MAX}
            title="放大棋盘"
            style={{ ...ZOOM_BTN, opacity: zoom >= ZOOM_MAX ? 0.4 : 1 }}
          >
            +
          </button>
        </span>
      </div>

      <div style={{
        width: boardW, height: boardH, position: 'relative',
        background: 'linear-gradient(160deg,#f3e3bd,#e6d2a3 60%,#dcc79a)',
        borderRadius: 6, boxShadow: '0 6px 18px rgba(0,0,0,0.28), inset 0 0 0 1px #b99a63'
      }}>
        <svg width={boardW} height={boardH} style={{ position: 'absolute', left: 0, top: 0 }}>
          <g stroke="#6b4a20" strokeWidth={1.1} fill="none">
            {Array.from({ length: 10 }).map((_, i) => (
              <line key={`h${i}`} x1={padX} y1={padY + i * cellH} x2={padX + 8 * cellW} y2={padY + i * cellH} />
            ))}
            <line x1={padX} y1={padY} x2={padX} y2={padY + 9 * cellH} />
            <line x1={padX + 8 * cellW} y1={padY} x2={padX + 8 * cellW} y2={padY + 9 * cellH} />
            {Array.from({ length: 7 }).map((_, i) => (
              <g key={`v${i + 1}`}>
                <line x1={padX + (i + 1) * cellW} y1={padY} x2={padX + (i + 1) * cellW} y2={padY + 4 * cellH} />
                <line x1={padX + (i + 1) * cellW} y1={padY + 5 * cellH} x2={padX + (i + 1) * cellW} y2={padY + 9 * cellH} />
              </g>
            ))}
            <line x1={padX + 3 * cellW} y1={padY} x2={padX + 5 * cellW} y2={padY + 2 * cellH} />
            <line x1={padX + 5 * cellW} y1={padY} x2={padX + 3 * cellW} y2={padY + 2 * cellH} />
            <line x1={padX + 3 * cellW} y1={padY + 7 * cellH} x2={padX + 5 * cellW} y2={padY + 9 * cellH} />
            <line x1={padX + 5 * cellW} y1={padY + 7 * cellH} x2={padX + 3 * cellW} y2={padY + 9 * cellH} />
          </g>

          <g stroke="#6b4a20" strokeWidth={1.1}>
            {MARK_POSITIONS.map(({ x, y }) => {
              const cx = padX + x * cellW;
              const cy = padY + y * cellH;
              const g = 7 * scale;
              const off = 4 * scale;
              const corner = (sx: number, sy: number) => (
                <g key={`${x}-${y}-${sx}-${sy}`}>
                  <line x1={cx + sx * off} y1={cy + sy * (off + g)} x2={cx + sx * off} y2={cy + sy * off} />
                  <line x1={cx + sx * off} y1={cy + sy * off} x2={cx + sx * (off + g)} y2={cy + sy * off} />
                </g>
              );
              return (
                <g key={`${x}-${y}`}>
                  {corner(-1, -1)}{corner(1, -1)}{corner(-1, 1)}{corner(1, 1)}
                </g>
              );
            })}
          </g>

          <text x={padX + 2.4 * cellW} y={padY + 4.5 * cellH} textAnchor="middle" dominantBaseline="central"
            fontSize={26 * scale} fontFamily="'STKaiti','KaiTi',serif" fill="#6b4a20" letterSpacing={8 * scale}>
            楚河
          </text>
          <text x={padX + 5.6 * cellW} y={padY + 4.5 * cellH} textAnchor="middle" dominantBaseline="central"
            fontSize={26 * scale} fontFamily="'STKaiti','KaiTi',serif" fill="#6b4a20" letterSpacing={8 * scale}>
            汉界
          </text>

          {/* 纵线号：红方底边用汉字，黑方顶边用阿拉伯数字 */}
          <g fontSize={15 * scale} textAnchor="middle" dominantBaseline="central"
            fontFamily="'STKaiti','KaiTi',serif" fill="#8a6a3a">
            {RED_FILES.map((label, i) => {
              const x = padX + (8 - i) * cellW;
              return (
                <text key={`red-${label}`} x={x} y={padY + 9 * cellH + fileOffset}>
                  {label}
                </text>
              );
            })}
          </g>
          <g fontSize={15 * scale} textAnchor="middle" dominantBaseline="central" fill="#8a6a3a">
            {BLACK_FILES.map((label, i) => {
              const x = padX + i * cellW;
              return (
                <text key={`black-${label}`} x={x} y={padY - fileOffset}>
                  {label}
                </text>
              );
            })}
          </g>
        </svg>

        {/* 交点点击层：覆盖全部 90 个交点 */}
        <div style={{ position: 'absolute', inset: 0 }}>
          {Array.from({ length: 10 }).map((_, y) =>
            Array.from({ length: 9 }).map((_, x) => (
              <div
                key={`cell-${x}-${y}`}
                onClick={() => handleClick(x, y)}
                style={{
                  position: 'absolute',
                  left: padX + x * cellW - cellW / 2,
                  top: padY + y * cellH - cellH / 2,
                  width: cellW,
                  height: cellH,
                  cursor: 'pointer'
                }}
              />
            ))
          )}
        </div>

        {/* 可达目标点标注 */}
        {targets.map(t => {
          const isCapture = captureSet.has(`${t.x},${t.y}`);
          return (
            <div
              key={`t-${t.x}-${t.y}`}
              style={{
                position: 'absolute',
                left: padX + t.x * cellW,
                top: padY + t.y * cellH,
                transform: 'translate(-50%,-50%)',
                width: pieceSize, height: pieceSize,
                borderRadius: '50%',
                pointerEvents: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}
            >
              {isCapture ? (
                <div style={{
                  width: pieceSize, height: pieceSize, borderRadius: '50%',
                  border: '3px solid rgba(224,49,49,0.85)',
                  background: 'rgba(224,49,49,0.12)'
                }} />
              ) : (
                <div style={{
                  width: 12 * scale, height: 12 * scale, borderRadius: '50%',
                  background: 'rgba(60,110,40,0.55)',
                  boxShadow: '0 0 0 3px rgba(60,110,40,0.18)'
                }} />
              )}
            </div>
          );
        })}

        {/* 棋子层 */}
        {pieces.map((p: any) => (
          <div
            key={p.id}
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleClick(p.pos.x, p.pos.y); }}
            style={{
              position: 'absolute',
              left: padX + p.pos.x * cellW,
              top: padY + p.pos.y * cellH,
              transform: 'translate(-50%, -50%)',
              cursor: 'pointer'
            }}
          >
            <PieceGlyph
              type={p.type}
              camp={p.camp}
              size={pieceSize}
              selected={!!selected && selected.x === p.pos.x && selected.y === p.pos.y}
              check={checkedCamp === p.camp && (p.type === '帅' || p.type === '将')}
              lastMove={!!lastMove && (
                (lastMove.from.x === p.pos.x && lastMove.from.y === p.pos.y) ||
                (lastMove.to.x === p.pos.x && lastMove.to.y === p.pos.y)
              )}
            />
          </div>
        ))}

        {/* 将军提示：棋盘中央短暂弹出「将军」印章 */}
        {checkedCamp && checkFlash && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: 'none', zIndex: 5
          }}>
            <svg
              width={200 * scale} height={200 * scale} viewBox="0 0 220 220"
              style={{ animation: 'check-pop 1.8s ease-out forwards', filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.25))' }}
            >
              <circle cx="110" cy="110" r="104" fill="rgba(255,246,220,0.9)" />
              <circle cx="110" cy="110" r="88" fill="#fffaf0" stroke="#b3271b" strokeWidth="7" />
              <circle cx="110" cy="110" r="76" fill="none" stroke="#b3271b" strokeWidth="2"
                strokeDasharray="6 5" opacity="0.65" />
              <text x="110" y="108" textAnchor="middle" dominantBaseline="central"
                fontSize="62" fontWeight="700" letterSpacing="4"
                fontFamily="'STKaiti','KaiTi','Songti SC',serif" fill="#b3271b">
                将军
              </text>
              <text x="110" y="160" textAnchor="middle" dominantBaseline="central"
                fontSize="14" letterSpacing="5"
                fontFamily="'STKaiti','KaiTi',serif" fill="#c94a3a">
                CHECK
              </text>
            </svg>
          </div>
        )}

        {/* 终局遮罩 */}
        {status.result && (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 6,
            background: 'rgba(250,247,240,0.72)', backdropFilter: 'blur(1.5px)',
            borderRadius: 6, pointerEvents: 'none'
          }}>
            <div style={{
              fontSize: 44, fontFamily: "'STKaiti','KaiTi',serif", fontWeight: 700,
              color: status.result === 'draw' ? '#495057' : status.result === 'red_win' ? '#c92a2a' : '#212529'
            }}>
              {status.result === 'draw' ? '和 棋' : status.result === 'red_win' ? '红方胜' : '黑方胜'}
            </div>
            {status.reason && status.reason !== '将死' && (
              <div style={{ fontSize: 15, color: '#7a6a52', letterSpacing: 2 }}>{status.reason}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
