import React, { useEffect, useRef } from 'react';
import { NotationStyle, NOTATION_STYLE_LABELS } from '../notation';

interface Game {
  nodes: Record<string, any>;
  nodeNotations: Record<string, { text: string; check: boolean; mate: boolean }>;
  childIndex: Record<string, string[]>;
  viewLine: string[];
  currentId: string | null;
  currentStep: number;
  jumpToStep: (step: number) => void;
  switchToNode: (id: string) => void;
  undo: () => void;
  redo: () => void;
  notationStyle: NotationStyle;
  setNotationStyle: (s: NotationStyle) => void;
  addCheckpoint: (label?: string) => { checkpoint: any; duplicated: boolean };
}

const STYLES: NotationStyle[] = ['chinese', 'iccs', 'western', 'coord'];

/** 回退一步：👈 手势 */
const IconUndo = () => (
  <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1, display: 'inline-block' }}>👈</span>
);

/** 前进一步：👉 手势 */
const IconRedo = () => (
  <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1, display: 'inline-block' }}>👉</span>
);

/** 前进后退按钮样式：宽扁造型，便于点击 */
const NAV_BTN: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  width: 84, height: 30, padding: '0 8px', cursor: 'pointer',
  border: '1px solid #d9c9a3', borderRadius: 5, background: '#fff',
  color: '#5a4326', whiteSpace: 'nowrap', flexShrink: 0
};

export default function MoveList({ game, height = 320 }: { game: Game; height?: number }) {
  const {
    nodes, nodeNotations, childIndex, viewLine, currentId, currentStep,
    jumpToStep, undo, redo, notationStyle, setNotationStyle
  } = game;
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  // 当前着法始终保持在可见区域
  useEffect(() => {
    const c = listRef.current;
    const a = activeRef.current;
    if (!c || !a) return;
    const top = a.offsetTop;
    const bottom = top + a.offsetHeight;
    if (top < c.scrollTop || bottom > c.scrollTop + c.clientHeight) {
      c.scrollTop = top - c.clientHeight / 2 + a.offsetHeight / 2;
    }
  }, [currentStep, currentId, viewLine.length, nodes]);

  /** 单个着法单元格 */
  const renderCell = (id: string, index: number) => {
    const node = nodes[id];
    const ent = nodeNotations[id];
    const text = ent?.text ?? node?.notation ?? '';
    const isActive = currentId === id;
    const isFuture = index > currentStep - 1 && currentId !== null;
    const siblings = childIndex[node?.parentId ?? '__root__'] ?? [];
    const showFork = siblings.length > 1;

    return (
      <div
        onClick={() => jumpToStep(index + 1)}
        title="跳转到该手"
        style={{
          flex: 1, minWidth: 0, cursor: 'pointer', padding: '2px 6px', borderRadius: 4,
          background: isActive ? '#fff3cd' : 'transparent',
          fontWeight: isActive ? 600 : 400,
          color: isFuture ? '#aaa' : node?.player === 'red' ? '#b3271b' : '#1d1d1d',
          display: 'flex', alignItems: 'center', gap: 4,
          whiteSpace: 'nowrap', overflow: 'hidden'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{text}</span>
        {ent?.check && <span style={{ fontSize: 10, color: '#e03131', flexShrink: 0 }}>将</span>}
        {showFork && (
          <span style={{ fontSize: 10, color: '#7048e8', flexShrink: 0 }} title="此处存在分叉">⑂</span>
        )}
      </div>
    );
  };

  /** 渲染一个回合（红黑并排） */
  const renderPair = (redId: string | undefined, blackId: string | undefined, pairIndex: number) => {
    const redIdx = pairIndex * 2;
    const blackIdx = redIdx + 1;
    const redActive = redId ? currentId === redId : false;
    const blackActive = blackId ? currentId === blackId : false;

    return (
      <div key={`pair-${pairIndex}`} style={{ padding: '1px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            width: 26, flex: '0 0 26px', textAlign: 'right', color: '#b08d4f', fontSize: 11.5,
            fontVariantNumeric: 'tabular-nums'
          }}>
            {pairIndex + 1}.
          </span>
          <div ref={redActive ? activeRef : undefined} style={{ flex: 1, display: 'flex', minWidth: 0 }}>
            {redId ? renderCell(redId, redIdx) : <span style={{ flex: 1 }} />}
          </div>
          <div ref={blackActive ? activeRef : undefined} style={{ flex: 1, display: 'flex', minWidth: 0 }}>
            {blackId ? renderCell(blackId, blackIdx) : <span style={{ flex: 1 }} />}
          </div>
        </div>
      </div>
    );
  };

  const pairCount = Math.ceil(viewLine.length / 2);

  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
        {STYLES.map(s => (
          <button
            key={s}
            onClick={() => setNotationStyle(s)}
            style={{
              padding: '3px 10px', fontSize: 12, borderRadius: 12, cursor: 'pointer',
              border: notationStyle === s ? '1px solid #b3271b' : '1px solid #ccc',
              background: notationStyle === s ? '#b3271b' : '#fff',
              color: notationStyle === s ? '#fff' : '#555'
            }}
          >
            {NOTATION_STYLE_LABELS[s]}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 8, alignItems: 'center' }}>
        <span style={{ color: '#888', fontSize: 11, flex: 1 }}>
          点击着法可跳转
        </span>
        <button
          onClick={undo}
          disabled={currentStep === 0}
          title="回退一步：回到上一手"
          style={{ ...NAV_BTN, gap: 4, opacity: currentStep === 0 ? 0.4 : 1, cursor: currentStep === 0 ? 'not-allowed' : 'pointer' }}
        >
          <IconUndo />
          <span style={{ fontSize: 12 }}>上一步</span>
        </button>
        <button
          onClick={redo}
          disabled={currentStep >= viewLine.length}
          title="前进一步：走到下一手"
          style={{ ...NAV_BTN, gap: 4, opacity: currentStep >= viewLine.length ? 0.4 : 1, cursor: currentStep >= viewLine.length ? 'not-allowed' : 'pointer' }}
        >
          <span style={{ fontSize: 12 }}>下一步</span>
          <IconRedo />
        </button>
      </div>

      <div
        ref={listRef}
        style={{
          height, overflowY: 'auto', overflowX: 'hidden', border: '1px solid #e2e2e2', borderRadius: 6,
          padding: '10px 14px 14px 10px', background: '#fcfcfc', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        {viewLine.length === 0 ? (
          <div style={{ color: '#aaa', padding: 16, textAlign: 'center' }}>暂无着法</div>
        ) : (
          <div style={{ fontSize: 13.5 }}>
            {Array.from({ length: pairCount }).map((_, i) =>
              renderPair(viewLine[i * 2], viewLine[i * 2 + 1], i)
            )}
          </div>
        )}
      </div>
    </div>
  );
}
