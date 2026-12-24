import React, { useEffect, useState } from 'react';
import { useGame } from '../core/useGame';
import ChessBoard from '../core/components/ChessBoard';
import MoveList from '../core/components/MoveList';
import TreeView from '../core/components/TreeView';

export default function App() {
  const game = useGame();

  const handleExport = () => {
    const data = game.exportGame();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiangqi-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportNotation = () => {
    const text = game.exportNotation();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiangqi-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPGN = () => {
    const text = game.exportPGN();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiangqi-${Date.now()}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string);
        game.importGame(data);
      } catch (err) {
        alert('导入失败，文件格式错误');
      }
    };
    reader.readAsText(file);
  };

  const handleImportPGN = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = reader.result as string;
        game.importNotation(text);
      } catch (err) {
        alert('导入失败');
      }
    };
    reader.readAsText(file);
  };

  /** 窄屏（iPad 竖屏 / 手机）改为上下堆叠 */
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const check = () => setNarrow(window.innerWidth < 900);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /** 全屏模式 */
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* 浏览器不允许时忽略 */
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', flexDirection: 'column', fontFamily: 'sans-serif' }}>
      <div style={{
        padding: '8px 16px', borderBottom: '1px solid #e3e3e3', display: 'flex', gap: 8,
        flexWrap: 'wrap', alignItems: 'center', background: '#fafafa'
      }}>
        <strong style={{ marginRight: 8, color: '#8a5a2b' }}>中国象棋摆谱</strong>
        <button onClick={handleExport}>导出 JSON</button>
        <button onClick={handleExportNotation}>导出记谱文本</button>
        <button onClick={handleExportPGN}>导出 PGN</button>
        <label style={{ cursor: 'pointer' }}>
          <input type="file" accept="application/json" onChange={handleImport} style={{ display: 'none' }} />
          <span style={{ border: '1px solid #ccc', padding: '3px 8px', borderRadius: 4, background: '#fff' }}>导入 JSON</span>
        </label>
        <label style={{ cursor: 'pointer' }}>
          <input type="file" accept=".pgn,.txt,text/plain" onChange={handleImportPGN} style={{ display: 'none' }} />
          <span style={{ border: '1px solid #ccc', padding: '3px 8px', borderRadius: 4, background: '#fff' }}>导入 PGN/记谱</span>
        </label>
        <button onClick={game.reset}>重置棋局</button>
        <button
          onClick={toggleFullscreen}
          title={fullscreen ? '退出全屏' : '进入全屏模式'}
          style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {fullscreen ? (
              <>
                <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
              </>
            ) : (
              <>
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
              </>
            )}
          </svg>
          {fullscreen ? '退出全屏' : '全屏'}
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
          <MoveList game={game} />
          <TreeView game={game} />
        </div>
      </div>
    </div>
  );
}
