import React, { useEffect, useState } from 'react';
import { useGame } from '../core/useGame';
import { unlockAudio } from '../core/sound';
import ChessBoard from '../core/components/ChessBoard';
import MoveList from '../core/components/MoveList';
import TreeView from '../core/components/TreeView';

/** 导出 PGN 图标 */
const IconPGN = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M8.5 13h7M8.5 16.5h4.5" />
  </svg>
);

/** 导出记谱文本图标 */
const IconText = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M8.5 12.5h7M8.5 16h7M8.5 19.5h3" />
  </svg>
);

/** 导出记忆树 JSON 图标 */
const IconTree = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v3.5" />
    <path d="M12 7.5H6.5a1 1 0 0 0-1 1V12" />
    <path d="M12 7.5h5.5a1 1 0 0 1 1 1V12" />
    <circle cx="12" cy="3" r="1.6" />
    <circle cx="5.5" cy="14" r="1.6" />
    <circle cx="18.5" cy="14" r="1.6" />
    <path d="M5.5 15.6V19h13v-3.4" />
  </svg>
);

/** 导入图标 */
const IconImport = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v11" />
    <path d="M8.5 10.5 12 14l3.5-3.5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

/** 重置棋局图标 */
const IconReset = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </svg>
);

/** 工具栏按钮样式 */
const TOOL_BTN: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 5,
  padding: '4px 10px', fontSize: 12.5, borderRadius: 5, cursor: 'pointer',
  border: '1px solid #d9c9a3', background: '#fff', color: '#5a4326',
  whiteSpace: 'nowrap'
};

/** 分组标题样式 */
const GROUP_LABEL: React.CSSProperties = {
  fontSize: 12, color: '#8a7a5a', whiteSpace: 'nowrap'
};

/** 记谱风格对应的文件名标记 */
const STYLE_FILE_TAG: Record<string, string> = {
  chinese: 'cn',
  iccs: 'iccs',
  western: 'en',
  coord: 'coord'
};

export default function App() {
  const game = useGame();
  const styleTag = STYLE_FILE_TAG[game.notationStyle] ?? 'cn';

  const download = (text: string, filename: string, mime: string) => {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /** 导出当前主线为 PGN */
  const handleExportPGN = () => {
    download(game.exportPGN(), `xiangqi-${styleTag}-${Date.now()}.pgn`, 'application/x-chess-pgn');
    game.markSaved();
  };

  /** 导出当前主线为记谱文本 */
  const handleExportNotation = () => {
    download(game.exportNotation(), `xiangqi-${styleTag}-${Date.now()}.txt`, 'text/plain;charset=utf-8');
    game.markSaved();
  };

  /** 导出完整记忆树（含全部分支与备注）为 JSON */
  const handleExportTree = () => {
    download(
      JSON.stringify(game.exportGame(), null, 2),
      `xiangqi-tree-${styleTag}-${Date.now()}.json`,
      'application/json'
    );
    game.markSaved();
  };

  /** 导入棋谱：按扩展名自动识别 JSON 记忆树或记谱文本 */
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          game.importGame(JSON.parse(text));
          showHint('已导入记忆树');
        } catch {
          alert('导入失败：JSON 文件格式错误');
        }
        return;
      }
      const { parsed, skipped } = game.importNotation(text);
      if (parsed === 0) {
        alert(
          '导入失败：未识别到有效的棋谱着法。\n\n' +
          '支持中文记谱、ICCS、英文、坐标四种格式，\n' +
          '请确认文件内容为上述任一记谱格式。'
        );
      } else if (skipped > 0) {
        showHint(`已导入 ${parsed} 手，${skipped} 处未识别`, true);
      } else {
        showHint(`已导入 ${parsed} 手`);
      }
    };
    reader.readAsText(file);
  };

  /** 操作提示（导入结果等），数秒后自动消失 */
  const [hint, setHint] = useState<{ text: string; warn?: boolean } | null>(null);
  const showHint = (text: string, warn = false) => {
    setHint({ text, warn });
    window.setTimeout(() => setHint(null), 3200);
  };

  /** 窄屏（iPad 竖屏 / 手机）改为上下堆叠；同时记录窗口高度用于面板高度分配 */
  const [narrow, setNarrow] = useState(false);
  const [viewportH, setViewportH] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  useEffect(() => {
    const check = () => {
      setNarrow(window.innerWidth < 900);
      setViewportH(window.innerHeight);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /** 首次点击时解锁音频上下文，保证落子音效稳定播放 */
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  /** 供主进程在关闭窗口时读取当前棋谱与未保存状态 */
  useEffect(() => {
    (window as any).__xiangqiGetGame = () =>
      Object.keys(game.nodes).length > 0 ? game.exportGame() : null;
    (window as any).__xiangqiIsDirty = () => game.dirty;
    return () => {
      delete (window as any).__xiangqiGetGame;
      delete (window as any).__xiangqiIsDirty;
    };
  }, [game]);

  /** 重置棋局：有未保存落子时先询问是否保存，否则仅确认是否重置 */
  const handleReset = async () => {
    const api = (window as any).electronAPI;
    if (game.dirty) {
      if (api?.confirmDialog) {
        const choice: number = await api.confirmDialog({
          message: '当前有未保存的落子，是否保存棋谱？',
          detail: '选择「保存并重置」可将棋谱导出为 JSON 文件。',
          buttons: ['保存并重置', '不保存重置', '取消']
        });
        if (choice === 2) return;
        if (choice === 0) {
          let saved = false;
          if (api.saveGameJson) {
            const result = await api.saveGameJson(game.exportGame(), `xiangqi-${styleTag}-${Date.now()}.json`);
            saved = !!result?.saved;
          } else {
            handleExportTree();
            saved = true;
          }
          if (!saved) return; // 取消保存对话框：不重置
          game.markSaved();
        }
        game.reset();
        return;
      }
      // 浏览器环境回退
      if (window.confirm('当前有未保存的落子，是否保存棋谱后重置？')) {
        handleExportTree();
        game.markSaved();
        game.reset();
      } else if (window.confirm('不保存并重置棋盘？')) {
        game.reset();
      }
      return;
    }

    // 无未保存落子：仅确认是否重置
    if (api?.confirmDialog) {
      const choice: number = await api.confirmDialog({
        message: '确定要重置棋盘吗？',
        buttons: ['重置', '取消']
      });
      if (choice === 0) game.reset();
    } else if (window.confirm('确定要重置棋盘吗？')) {
      game.reset();
    }
  };

  /**
   * 侧栏两个滚动框的高度：按窗口（含系统全屏）高度分配，窗口越高框越大。
   * 预留约 380px：顶部工具栏、侧栏内边距、标题、面板内固定控件，
   * 以及两个滚动框自身的 padding 与边框（height 按 content-box 计算）。
   * 记忆树占比略低于着法框，避免全屏时侧栏总高度溢出出现滚动条。
   */
  const listBudget = Math.max(0, viewportH - 380);
  const moveListHeight = narrow ? 320 : Math.round(Math.min(800, Math.max(320, listBudget * 0.58)));
  const treeHeight = narrow ? 280 : Math.round(Math.min(640, Math.max(280, listBudget * 0.42)));

  return (
    <div style={{ display: 'flex', height: '100vh', flexDirection: 'column', fontFamily: 'sans-serif' }}>
      <div style={{
        padding: '8px 16px', borderBottom: '1px solid #e3e3e3', display: 'flex', gap: 10,
        flexWrap: 'wrap', alignItems: 'center', background: '#fafafa'
      }}>
        <strong style={{ marginRight: 4, color: '#8a5a2b' }}>中国象棋摆谱</strong>

        {/* 当前主线：仅导出这条主线 */}
        <span style={GROUP_LABEL}>当前棋谱主线：</span>
        <button
          onClick={handleExportPGN}
          title="把当前主线棋谱导出为 PGN 文件（含标准标签头，便于导入其他象棋软件）"
          style={TOOL_BTN}
        >
          <IconPGN /> 导出 PGN
        </button>
        <button
          onClick={handleExportNotation}
          title="把当前主线棋谱导出为纯文本记谱（每行一回合）"
          style={TOOL_BTN}
        >
          <IconText /> 导出记谱文本
        </button>

        {/* 记忆树：导出全部分支与备注 */}
        <span style={{ ...GROUP_LABEL, marginLeft: 10 }}>棋谱记忆树：</span>
        <button
          onClick={handleExportTree}
          title="把完整记忆树导出为 JSON（含全部分支、备注与记谱风格，可再次导入还原）"
          style={TOOL_BTN}
        >
          <IconTree /> 导出
        </button>

        <label style={{ cursor: 'pointer', marginLeft: 10 }}>
          <input
            type="file"
            accept=".json,.pgn,.txt,application/json,text/plain"
            onChange={handleImport}
            style={{ display: 'none' }}
          />
          <span
            title="导入棋谱：.json 还原完整记忆树，.pgn / .txt 自动识别中文 / ICCS / 英文 / 坐标记谱"
            style={{ ...TOOL_BTN }}
          >
            <IconImport /> 导入
          </span>
        </label>

        {hint && (
          <span
            role="status"
            style={{
              fontSize: 12, padding: '3px 10px', borderRadius: 12,
              color: hint.warn ? '#a15c07' : '#2b6b3f',
              background: hint.warn ? '#fdf3e0' : '#eaf5ee',
              border: `1px solid ${hint.warn ? '#ecdcb5' : '#c6e2d0'}`,
              whiteSpace: 'nowrap'
            }}
          >
            {hint.text}
          </span>
        )}

        <button
          onClick={handleReset}
          title="清空当前棋局与记忆树，重新开始"
          style={{ ...TOOL_BTN, marginLeft: 'auto' }}
        >
          <IconReset /> 重置棋局
        </button>
      </div>
      <div style={{ display: 'flex', flex: 1, minHeight: 0, flexDirection: narrow ? 'column' : 'row' }}>
        <div style={{
          flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center',
          overflow: 'auto', padding: narrow ? 8 : 12, scrollbarGutter: 'stable', minWidth: 0,
          minHeight: narrow ? 0 : undefined
        }}>
          <ChessBoard game={game} />
        </div>
        <div style={{
          width: narrow ? '100%' : 360, flexShrink: 0,
          borderLeft: narrow ? 'none' : '1px solid #e3e3e3',
          borderTop: narrow ? '1px solid #e3e3e3' : 'none',
          padding: narrow ? '10px 14px' : '16px 20px',
          overflow: 'auto', scrollbarGutter: 'stable',
          maxHeight: narrow ? '42vh' : undefined
        }}>
          <h3 style={{ marginTop: 0 }}>棋谱</h3>
          <MoveList game={game} height={moveListHeight} />
          <TreeView game={game} height={treeHeight} />
        </div>
      </div>
    </div>
  );
}
