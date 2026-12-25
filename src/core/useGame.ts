import { useState, useMemo, useCallback, useEffect } from 'react';
import { createInitialPieces } from './board';
import { Piece, Pos, MoveRecord, Camp, PieceType, Checkpoint } from './types';
import { isInCheck, applyMove, isLegalMove } from './rules';
import { NotationStyle, buildNotationEntries, buildNodeNotations, parseNotation } from './notation';
import { evaluateStatus } from './status';
import { buildChildIndex, buildPath, pathMoves, branchesOf, newestChain, computeCheckpointParents } from './tree';
import { roundOfHand } from './notation';

let uidCounter = 0;
const nextUid = () => `m${Date.now().toString(36)}${(uidCounter++).toString(36)}`;

interface Internal {
  nodes: Record<string, MoveRecord>;
  currentId: string | null;
  checkpoints: Checkpoint[];
  notationStyle: NotationStyle;
  selected: Pos | null;
  /** 是否有未保存（未导出）的落子或备注变更 */
  dirty: boolean;
}

const EMPTY: Internal = {
  nodes: {},
  currentId: null,
  checkpoints: [],
  notationStyle: 'chinese',
  selected: null,
  dirty: false
};

/** 按着法序列重放得到局面 */
function replayBoard(initial: Piece[], moves: MoveRecord[]): Piece[] {
  let board = initial.map(p => ({ ...p, pos: { ...p.pos } }));
  for (const mv of moves) {
    const piece = board.find(
      p => p.pos.x === mv.from.x && p.pos.y === mv.from.y && p.type === mv.pieceType && p.camp === mv.player
    );
    if (!piece) continue;
    board = applyMove(board, piece, mv.to);
  }
  return board;
}

/** 依据「棋谱前缀」重算所有备注标记的父子关系，保证导出数据一致 */
function attachParents(list: Checkpoint[], nodes: Record<string, MoveRecord>): Checkpoint[] {
  const parents = computeCheckpointParents(list, nodes);
  return list.map(c => ({ ...c, parentId: parents[c.id] ?? null }));
}

export function useGame() {
  const [state, setState] = useState<Internal>(EMPTY);
  const { nodes, currentId, checkpoints, notationStyle, selected, dirty } = state;

  const initialPieces = useMemo(() => createInitialPieces(), []);

  /** 当前局面所处的路径（从起始到当前节点） */
  const pathToCurrent = useMemo(() => buildPath(nodes, currentId), [nodes, currentId]);
  /** 当前局面的着法（游标之前） */
  const moves = useMemo(() => pathMoves(nodes, pathToCurrent), [nodes, pathToCurrent]);
  /** 父子索引 */
  const childIndex = useMemo(() => buildChildIndex(nodes), [nodes]);
  /** 当前节点的子分支 */
  const branches = useMemo(() => branchesOf(childIndex, currentId), [childIndex, currentId]);

  /**
   * 展示用棋谱线：游标所在路径 + 该节点向下「最新」的一条后续链。
   * 这样跳回较早的一步时，后续着法仍然可见；分叉后走新的一路时展示新分支。
   */
  const viewLine = useMemo(() => {
    const chain = newestChain(nodes, childIndex, currentId);
    return [...pathToCurrent, ...chain];
  }, [pathToCurrent, childIndex, currentId, nodes]);
  const viewMoves = useMemo(() => pathMoves(nodes, viewLine), [nodes, viewLine]);

  const entries = useMemo(
    () => buildNotationEntries(viewMoves, initialPieces, notationStyle),
    [viewMoves, initialPieces, notationStyle]
  );
  const notations = useMemo(() => entries.map(e => e.text), [entries]);

  /** 全树每个节点的记谱，用于展示分支 */
  const nodeNotations = useMemo(
    () => buildNodeNotations(nodes, initialPieces, notationStyle),
    [nodes, initialPieces, notationStyle]
  );

  /** 当前局面 */
  const pieces = useMemo(() => replayBoard(initialPieces, moves), [initialPieces, moves]);

  /** 游标所在手数（已走的着法数） */
  const currentStep = moves.length;
  /** 展示线上的总手数 */
  const totalSteps = viewMoves.length;
  const currentPlayer: Camp = currentStep % 2 === 0 ? 'red' : 'black';

  const checkedCamp = useMemo(() => {
    if (isInCheck(pieces, 'red')) return 'red' as Camp;
    if (isInCheck(pieces, 'black')) return 'black' as Camp;
    return null;
  }, [pieces]);

  /** 当前所在回合：一个回合 = 红方一手 + 黑方一手 */
  const round = roundOfHand(currentStep);
  /** 展示线上的总回合数 */
  const totalRounds = Math.ceil(totalSteps / 2);

  const status = useMemo(
    () => evaluateStatus(pieces, moves, initialPieces, currentPlayer),
    [pieces, moves, initialPieces, currentPlayer]
  );

  /** 走一步：在当前节点下创建子节点；若已存在分支则保留旧分支 */
  const makeMove = useCallback((from: Pos, to: Pos) => {
    let result = false;

    setState(prev => {
      const prevMoves = pathMoves(prev.nodes, buildPath(prev.nodes, prev.currentId));
      const board = replayBoard(initialPieces, prevMoves);
      const player: Camp = prevMoves.length % 2 === 0 ? 'red' : 'black';
      const piece = board.find(p => p.pos.x === from.x && p.pos.y === from.y);
      if (!piece || piece.camp !== player) return prev;
      if (!isLegalMove(board, piece, to)) return prev;

      const uid = nextUid();
      const node: MoveRecord = {
        uid,
        parentId: prev.currentId,
        step: prevMoves.length + 1,
        player,
        pieceType: piece.type,
        from,
        to,
        notation: ''
      };

      // 旧着法不会被覆盖：同一局面下的不同着法会自然形成并列分支
      result = true;
      return {
        ...prev,
        nodes: { ...prev.nodes, [uid]: node },
        currentId: uid,
        selected: null,
        dirty: true
      };
    });

    return result;
  }, [initialPieces]);

  /** 跳到展示线的第 step 手（0 = 初始局面）；跨多手跳转时自动存档当前局面 */
  const jumpToStep = useCallback((step: number) => {
    setState(prev => {
      const path = buildPath(prev.nodes, prev.currentId);
      const chain = newestChain(prev.nodes, buildChildIndex(prev.nodes), prev.currentId);
      const line = [...path, ...chain];
      if (step < 0 || step > line.length) return prev;
      const id = step === 0 ? null : line[step - 1];
      return { ...prev, currentId: id, selected: null };
    });
  }, []);

  /** 切换到某个分支节点 */
  const switchToNode = useCallback((id: string) => {
    setState(prev => {
      if (!prev.nodes[id]) return prev;
      return { ...prev, currentId: id, selected: null };
    });
  }, []);

  const undo = useCallback(() => jumpToStep(currentStep - 1), [jumpToStep, currentStep]);
  const redo = useCallback(() => jumpToStep(currentStep + 1), [jumpToStep, currentStep]);

  /** 节点记忆：记录当前时刻。同一局面已记录过则不再重复创建 */
  const addCheckpoint = useCallback((label?: string) => {
    let created: Checkpoint | null = null;
    let duplicated = false;
    setState(prev => {
      const line = buildPath(prev.nodes, prev.currentId);
      const mv = pathMoves(prev.nodes, line);
      const lastId = line[line.length - 1] ?? null;
      // 同一局面已有标记 → 不重复创建，只更新备注
      const same = prev.checkpoints.find(c => (c.nodeId ?? null) === (prev.currentId ?? null));
      if (same) {
        duplicated = true;
        const next: Checkpoint = {
          ...same,
          label: label && label.trim() ? label.trim() : same.label
        };
        created = next;
        return {
          ...prev,
          checkpoints: prev.checkpoints.map(c => (c.id === same.id ? next : c)),
          dirty: true
        };
      }
      const cp: Checkpoint = {
        id: `cp-${nextUid()}`,
        nodeId: prev.currentId,
        step: mv.length,
        round: roundOfHand(mv.length),
        label: label ?? `第 ${roundOfHand(mv.length)} 回合`,
        notation: lastId ? nodeNotations[lastId]?.text ?? '' : '初始局面',
        createdAt: new Date().toISOString(),
        position: replayBoard(initialPieces, mv),
        moves: mv
      };
      created = cp;
      // 父子关系由「棋谱前缀」统一推导，与记录顺序无关
      return { ...prev, checkpoints: attachParents([...prev.checkpoints, cp], prev.nodes), dirty: true };
    });
    return { checkpoint: created, duplicated };
  }, [initialPieces, nodeNotations]);

  const removeCheckpoint = useCallback((id: string) => {
    setState(prev => ({ ...prev, checkpoints: prev.checkpoints.filter(c => c.id !== id), dirty: true }));
  }, []);

  const renameCheckpoint = useCallback((id: string, label: string) => {
    setState(prev => ({
      ...prev,
      checkpoints: prev.checkpoints.map(c =>
        c.id === id ? { ...c, label: label.trim() || c.label } : c
      ),
      dirty: true
    }));
  }, []);

  /** 标记为已保存（导出或保存成功后调用） */
  const markSaved = useCallback(() => {
    setState(prev => (prev.dirty ? { ...prev, dirty: false } : prev));
  }, []);

  const setNotationStyle = useCallback((s: NotationStyle) => {
    setState(prev => ({ ...prev, notationStyle: s }));
  }, []);

  const setSelected = useCallback((p: Pos | null) => {
    setState(prev => ({ ...prev, selected: p }));
  }, []);

  const exportGame = () => ({
    version: '2.0',
    createdAt: new Date().toISOString(),
    notationStyle,
    nodes,
    mainLine: viewLine,
    currentId,
    result: status.result,
    reason: status.reason,
    checkpoints
  });

  /**
   * 导出记谱文本：使用当前选择的记谱风格（所见即所得）。
   * 四种风格（中文 / ICCS / 英文 / 坐标）均可被本软件重新导入，往返一致。
   */
  const exportNotation = () => {
    const lines: string[] = [];
    for (let i = 0; i < notations.length; i += 2) {
      lines.push(`${notations[i] ?? ''} ${notations[i + 1] ?? ''}`.trim());
    }
    return lines.join('\n');
  };

  /** 导出 PGN：标准标签头 + 记谱正文（跟随当前记谱风格） */
  const exportPGN = () => {
    const resultTag = status.result === 'red_win' ? '1-0'
      : status.result === 'black_win' ? '0-1'
      : status.result === 'draw' ? '1/2-1/2' : '*';
    const header = [
      '[Event "中国象棋"]',
      '[GameType "Chinese Chess"]',
      `[Date "${new Date().toISOString().slice(0, 10)}"]`,
      '[Red "红方"]',
      '[Black "黑方"]',
      `[Result "${resultTag}"]`
    ].join('\n');
    return `${header}\n\n${exportNotation()}`;
  };

  const importGame = (data: any) => {
    if (!data) return;
    if (data.nodes) {
      const imported = data.nodes as Record<string, MoveRecord>;
      setState(prev => ({
        ...prev,
        nodes: imported,
        currentId: data.currentId ?? null,
        notationStyle: data.notationStyle ?? prev.notationStyle,
        checkpoints: Array.isArray(data.checkpoints)
          ? attachParents(data.checkpoints as Checkpoint[], imported)
          : prev.checkpoints,
        selected: null,
        dirty: false
      }));
      return;
    }
    // 兼容旧版线性棋谱
    if (!Array.isArray(data.moves)) return;
    setState(prev => {
      const built: Record<string, MoveRecord> = {};
      let parent: string | null = null;
      for (const mv of data.moves) {
        const uid = nextUid();
        built[uid] = { ...mv, uid, parentId: parent };
        parent = uid;
      }
      return {
        ...prev,
        nodes: built,
        currentId: parent,
        notationStyle: data.notationStyle ?? prev.notationStyle,
        selected: null,
        dirty: false
      };
    });
  };

  /** 导入记谱文本：返回解析到手数与无法识别的记法数；解析不出任何着法时不改动当前棋局 */
  const importNotation = (text: string): { parsed: number; skipped: number } => {
    const { moves: parsed, pieces: board, skipped } = parseNotation(text, initialPieces);
    if (parsed.length === 0) return { parsed: 0, skipped };
    setState(prev => {
      const built: Record<string, MoveRecord> = {};
      let parent: string | null = null;
      parsed.forEach((mv, i) => {
        const uid = nextUid();
        built[uid] = { ...mv, uid, parentId: parent, step: i + 1 };
        parent = uid;
      });
      return { ...prev, nodes: built, currentId: parent, selected: null, dirty: false };
    });
    void board;
    return { parsed: parsed.length, skipped };
  };

  const reset = useCallback(() => {
    setState({ ...EMPTY, notationStyle: state.notationStyle });
    try {
      localStorage?.removeItem('xiangqi-autosave');
    } catch {
      /* 忽略 */
    }
  }, [state.notationStyle]);

  /** 自动持久化：浏览器/iPad 环境下把棋谱存入 localStorage */
  useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    if (Object.keys(nodes).length === 0 && checkpoints.length === 0) return;
    try {
      const payload = {
        version: '2.0',
        nodes,
        currentId,
        notationStyle,
        checkpoints
      };
      localStorage.setItem('xiangqi-autosave', JSON.stringify(payload));
    } catch {
      /* 超出配额时忽略 */
    }
  }, [nodes, currentId, notationStyle, checkpoints]);

  /** 启动时恢复上次自动保存 */
  useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem('xiangqi-autosave');
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || !data.nodes) return;
      setState(prev => {
        if (Object.keys(prev.nodes).length > 0) return prev;
        return {
          ...prev,
          nodes: data.nodes,
          currentId: data.currentId ?? null,
          notationStyle: data.notationStyle ?? prev.notationStyle,
          checkpoints: Array.isArray(data.checkpoints) ? data.checkpoints : []
        };
      });
    } catch {
      /* 数据损坏时忽略 */
    }
  }, []);

  return {
    pieces,
    moves,
    notations,
    entries,
    nodes,
    nodeNotations,
    childIndex,
    branches,
    mainLine: viewLine,
    viewLine,
    currentId,
    dirty,
    markSaved,
    currentStep,
    totalSteps,
    totalRounds,
    currentPlayer,
    selected,
    setSelected,
    notationStyle,
    setNotationStyle,
    checkpoints,
    checkedCamp,
    round,
    status,
    makeMove,
    jumpToStep,
    switchToNode,
    undo,
    redo,
    addCheckpoint,
    removeCheckpoint,
    renameCheckpoint,
    exportGame,
    exportNotation,
    exportPGN,
    importGame,
    importNotation,
    reset
  };
}
