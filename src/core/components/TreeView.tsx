import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildForkNode, forkIdsOf, BranchLine, ForkNode } from '../tree';

interface Game {
  nodes: Record<string, any>;
  nodeNotations: Record<string, { text: string; check: boolean; mate: boolean }>;
  childIndex: Record<string, string[]>;
  currentId: string | null;
  switchToNode: (id: string) => void;
  jumpToStep: (step: number) => void;
  checkpoints: any[];
  addCheckpoint: (label?: string) => { checkpoint: any; duplicated: boolean };
  renameCheckpoint: (id: string, label: string) => void;
  removeCheckpoint: (id: string) => void;
}

const ROOT = '__root__';

export default function TreeView({ game, height = 280 }: { game: Game; height?: number }) {
  const {
    nodes, nodeNotations, childIndex, currentId, switchToNode, jumpToStep,
    checkpoints, addCheckpoint, renameCheckpoint, removeCheckpoint
  } = game;
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [hint, setHint] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  /** 备注按着法节点索引 */
  const notesByNode = useMemo(() => {
    const map: Record<string, any> = {};
    for (const cp of checkpoints) map[cp.nodeId ?? ROOT] = cp;
    return map;
  }, [checkpoints]);

  const existsAtCurrent = useMemo(
    () => checkpoints.some(c => (c.nodeId ?? null) === (currentId ?? null)),
    [checkpoints, currentId]
  );

  /** 整棵记忆树：根节点 + 所有分叉节点 */
  const rootNode = useMemo(() => buildForkNode(childIndex, null), [childIndex]);
  const forkIds = useMemo(() => forkIdsOf(childIndex), [childIndex]);

  useEffect(() => {
    const c = listRef.current;
    const a = activeRef.current;
    if (!c || !a) return;
    const top = a.offsetTop;
    if (top < c.scrollTop || top + a.offsetHeight > c.scrollTop + c.clientHeight) {
      c.scrollTop = top - c.clientHeight / 2 + a.offsetHeight / 2;
    }
  }, [currentId, nodes]);

  const toggle = (id: string) => {
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleAdd = () => {
    const { duplicated } = addCheckpoint(draft.trim() || undefined);
    setDraft('');
    setHint(duplicated ? '该手已有备注，已更新' : '');
    window.setTimeout(() => setHint(''), 2200);
  };

  const commitEdit = () => {
    if (editingId) renameCheckpoint(editingId, editingText);
    setEditingId(null);
    setEditingText('');
  };

  /** 备注标记 */
  const noteBadge = (nodeKey: string) => {
    const note = notesByNode[nodeKey];
    if (!note) return null;
    if (editingId === note.id) {
      return (
        <span
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}
        >
          <input
            autoFocus
            value={editingText}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingText(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') { setEditingId(null); setEditingText(''); }
            }}
            style={{ width: 84, padding: '0 4px', fontSize: 11, border: '1px solid #b3271b', borderRadius: 4 }}
          />
          <button onClick={commitEdit} style={{ fontSize: 10, padding: '0 4px', cursor: 'pointer' }}>存</button>
        </span>
      );
    }
    return (
      <span
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}
      >
        <span
          title={note.label}
          style={{
            fontSize: 10, color: '#8a6d3b', background: '#fdf6e3',
            border: '1px solid #ecdcb5', borderRadius: 6, padding: '0 4px',
            maxWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
          }}
        >
          {note.label}
        </span>
        <button
          onClick={(e: React.MouseEvent) => { e.stopPropagation(); setEditingId(note.id); setEditingText(note.label); }}
          title="修改备注"
          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#bbb', fontSize: 10, padding: 0 }}
        >
          ✎
        </button>
        <button
          onClick={(e: React.MouseEvent) => { e.stopPropagation(); removeCheckpoint(note.id); }}
          title="删除备注"
          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#ccc', fontSize: 11, padding: 0 }}
        >
          ×
        </button>
      </span>
    );
  };

  /**
   * 一个分支只占一行：
   * - 分支内还有分叉 → 直接展示那个分叉节点（它自己会显示「第几手 着法 ⑂ N 条分支」）
   * - 否则展示该分支的末端，点击即跳到该分支最新局面
   */
  const renderBranchRow = (line: BranchLine): React.ReactNode => {
    if (line.forkId) return renderForkNode(line.forkId);
    const tipId = line.moves[line.moves.length - 1];
    const tip = nodes[tipId];
    if (!tip) return null;
    const ent = nodeNotations[tipId];
    const isActive = currentId === tipId;
    return (
      <div
        key={tipId}
        ref={isActive ? activeRef : undefined}
        onClick={() => switchToNode(tipId)}
        title={`跳到该分支末端（第 ${tip.step} 手）`}
        style={{
          display: 'flex', alignItems: 'center', gap: 5, padding: '2px 4px', borderRadius: 4,
          cursor: 'pointer', background: isActive ? '#fff3cd' : 'transparent',
          flexWrap: 'nowrap', whiteSpace: 'nowrap', minWidth: 0
        }}
      >
        <span style={{ fontSize: 10, color: '#c4b79a', flexShrink: 0 }}>·</span>
        <span style={{ fontWeight: isActive ? 700 : 500, color: '#5a4326', flexShrink: 0 }}>第 {tip.step} 手</span>
        <span style={{ fontSize: 11.5, color: '#8a7a5a', flexShrink: 0 }}>{ent?.text ?? tip.notation}</span>
        {noteBadge(tipId)}
      </div>
    );
  };

  /** 分叉节点（或根节点）：一行标题 + 缩进的分支 */
  const renderForkNode = (nodeId: string | null): React.ReactNode => {
    const key = nodeId ?? ROOT;
    const node = nodeId ? nodes[nodeId] : null;
    const isActive = currentId === nodeId;
    const isCollapsed = collapsed.has(key);
    const tree: ForkNode = buildForkNode(childIndex, nodeId);
    const ent = nodeId ? nodeNotations[nodeId] : undefined;

    return (
      <div key={`fork-${key}`}>
        <div
          onClick={() => (nodeId ? switchToNode(nodeId) : jumpToStep(0))}
          style={{
            display: 'flex', alignItems: 'center', gap: 5, padding: '2px 4px', borderRadius: 4,
            cursor: 'pointer', background: isActive ? '#fff3cd' : 'transparent',
            flexWrap: 'nowrap', whiteSpace: 'nowrap', minWidth: 0
          }}
        >
          <button
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); toggle(key); }}
            disabled={tree.lines.length < 2}
            style={{
              border: 'none', background: 'transparent', padding: 0, width: 12, fontSize: 10,
              cursor: tree.lines.length < 2 ? 'default' : 'pointer',
              color: tree.lines.length < 2 ? 'transparent' : '#999'
            }}
          >
            {tree.lines.length < 2 ? '·' : isCollapsed ? '▸' : '▾'}
          </button>
          <span style={{ fontWeight: isActive ? 700 : 600, color: '#5a4326', flexShrink: 0 }}>
            {nodeId ? `第 ${node!.step} 手` : '初始局面'}
          </span>
          {nodeId && <span style={{ fontSize: 11.5, color: '#8a7a5a', flexShrink: 0 }}>{ent?.text ?? node!.notation}</span>}
          {tree.lines.length > 1 && (
            <span style={{ fontSize: 10, color: '#7048e8', flexShrink: 0 }} title="此处分叉">⑂ {tree.lines.length} 条分支</span>
          )}
          {noteBadge(key)}
        </div>

        {!isCollapsed && (
          <div style={{ marginLeft: 18 }}>
            {tree.lines.map(line => renderBranchRow(line))}
          </div>
        )}
      </div>
    );
  };

  const totalMoves = Object.keys(nodes).length;
  /** 所有分叉是否都已折叠，用于决定展开/折叠按钮的文字与动作 */
  const allCollapsed = forkIds.length > 0 && forkIds.every(id => collapsed.has(id));

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <strong style={{ fontSize: 13 }}>记忆树</strong>
        <span style={{ color: '#888', fontSize: 11 }}>
          {totalMoves} 手 · {forkIds.length} 处分叉
        </span>
        <button
          onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(forkIds))}
          disabled={forkIds.length === 0}
          title={allCollapsed ? '展开全部分支' : '折叠全部分支'}
          style={{
            marginLeft: 'auto', fontSize: 11, padding: '2px 8px',
            cursor: forkIds.length === 0 ? 'not-allowed' : 'pointer',
            opacity: forkIds.length === 0 ? 0.45 : 1
          }}
        >
          {allCollapsed ? '全部展开' : '全部折叠'}
        </button>
      </div>
      <div style={{ fontSize: 11, color: '#999', marginBottom: 6 }}>
        只展示根节点、分叉点与各分支末端；点标题行即可跳到该局面
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
        <input
          value={draft}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
          onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') handleAdd(); }}
          placeholder="给当前这一手加备注"
          style={{
            flex: 1, minWidth: 0, padding: '4px 8px', fontSize: 12,
            border: '1px solid #ddd', borderRadius: 4
          }}
        />
        <button
          onClick={handleAdd}
          title={existsAtCurrent ? '该手已有备注，可更新' : '添加备注'}
          style={{ padding: '4px 10px', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}
        >
          {existsAtCurrent ? '更新备注' : '加备注'}
        </button>
      </div>
      {hint && <div style={{ fontSize: 11, color: '#c47b17', marginBottom: 4 }}>{hint}</div>}

      <div
        ref={listRef}
        style={{
          height, overflow: 'auto', border: '1px solid #e2e2e2', borderRadius: 6,
          padding: '8px 10px', background: '#fcfcfc', fontSize: 12.5
        }}
      >
        {renderForkNode(null)}
      </div>
    </div>
  );
}
