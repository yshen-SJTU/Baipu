import React, { useEffect, useRef, useState } from 'react';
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
  exportGame: () => any;
  importGame: (data: any) => void;
  importNotation: (text: string) => void;
}

const STYLES: NotationStyle[] = ['chinese', 'iccs', 'western', 'coord'];

/** 文件夹（加载）图标 */
const IconOpen = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1H3V7z" />
    <path d="M3 10h18l-2 8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2l-0-8z" />
  </svg>
);

/** 磁盘（保存）图标 */
const IconSave = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <path d="M17 21v-8H7v8" />
    <path d="M7 3v5h8" />
  </svg>
);

export default function MoveList({ game }: { game: Game }) {
  const {
    nodes, nodeNotations, childIndex, viewLine, currentId, currentStep,
    jumpToStep, undo, redo, notationStyle, setNotationStyle,
    exportGame, importGame, importNotation
  } = game;
  const [savedHint, setSavedHint] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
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

  /** 尚未落子时不允许保存（无棋谱可存） */
  const canSave = currentStep > 0;

  /** 保存到文件：优先弹出系统「另存为」，不支持时回退为下载 */
  const saveToFile = async () => {
    if (!canSave) return;
    const data = JSON.stringify(exportGame(), null, 2);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const suggested = `xiangqi-${stamp}.json`;
    const picker = (window as any).showSaveFilePicker;
    if (typeof picker === 'function') {
      try {
        const handle = await picker({
          suggestedName: suggested,
          types: [{ description: '象棋棋谱 JSON', accept: { 'application/json': ['.json'] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(data);
        await writable.close();
        setSavedHint(`已保存：${handle.name}`);
        window.setTimeout(() => setSavedHint(''), 2600);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        // 其他异常 → 回退为下载
      }
    }

    // iPad / iOS Safari：不支持下载 Blob，改用系统分享面板导出到「文件」
    const file = new File([data], suggested, { type: 'application/json' });
    const nav = navigator as any;
    if (nav.canShare?.({ files: [file] }) && typeof nav.share === 'function') {
      try {
        await nav.share({ files: [file], title: '象棋棋谱' });
        setSavedHint('已导出，请在分享面板选择「存储到文件」');
        window.setTimeout(() => setSavedHint(''), 2600);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    // 最后的兜底：直接下载（桌面浏览器 / Chrome on iPad）
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggested;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSavedHint(`已下载：${suggested}`);
    window.setTimeout(() => setSavedHint(''), 2600);
  };

  /** 从文件加载棋谱 */
  const onLoadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          importGame(JSON.parse(text));
        } else {
          importNotation(text);
        }
        setSavedHint(`已加载：${file.name}`);
      } catch {
        setSavedHint('加载失败：文件格式不支持');
      }
      window.setTimeout(() => setSavedHint(''), 2600);
    };
    reader.readAsText(file);
  };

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
        <button
          onClick={() => fileRef.current?.click()}
          title="从文件加载棋谱（.json / .pgn / 记谱文本）"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <IconOpen /> 加载
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.pgn,.txt,application/json,text/plain"
          onChange={onLoadFile}
          style={{ display: 'none' }}
        />
        <button
          onClick={saveToFile}
          disabled={!canSave}
          title={canSave ? '把完整棋谱保存到文件（可指定文件名与位置）' : '尚未开始下棋，暂无可保存的棋谱'}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            opacity: canSave ? 1 : 0.45,
            cursor: canSave ? 'pointer' : 'not-allowed'
          }}
        >
          <IconSave /> 保存
        </button>
        <span style={{ color: savedHint ? '#c47b17' : '#888', fontSize: 11, flex: 1 }}>
          {savedHint || '点击着法可跳转'}
        </span>
        <button onClick={undo} title="回退一步">◀</button>
        <button onClick={redo} title="前进一步">▶</button>
      </div>

      <div
        ref={listRef}
        style={{
          height: 320, overflowY: 'auto', overflowX: 'hidden', border: '1px solid #e2e2e2', borderRadius: 6,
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
