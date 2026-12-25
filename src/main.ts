import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';

let forceClose = false;

/** 记谱风格对应的文件名标记 */
const STYLE_FILE_TAG: Record<string, string> = {
  chinese: 'cn',
  iccs: 'iccs',
  western: 'en',
  coord: 'coord'
};

/** 弹出保存对话框并写入棋谱 JSON；取消时返回 saved: false */
async function saveGameJson(win: BrowserWindow, data: unknown, suggestedName?: string) {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const style = (data as { notationStyle?: string } | null)?.notationStyle ?? 'chinese';
  const tag = STYLE_FILE_TAG[style] ?? 'cn';
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: '保存棋谱',
    defaultPath: suggestedName ?? `xiangqi-${tag}-${stamp}.json`,
    filters: [{ name: '象棋棋谱 JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return { saved: false, canceled: true };
  await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  return { saved: true, filePath };
}

function registerIpc() {
  ipcMain.handle('save-game-json', async (event, data: unknown, suggestedName?: string) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { saved: false, canceled: true };
    return saveGameJson(win, data, suggestedName);
  });

  ipcMain.handle(
    'confirm-dialog',
    async (event, options: { message: string; detail?: string; buttons: string[] }) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win) return 0;
      const { response } = await dialog.showMessageBox(win, {
        type: 'question',
        buttons: options.buttons,
        defaultId: 0,
        cancelId: options.buttons.length - 1,
        title: '中国象棋摆谱',
        message: options.message,
        detail: options.detail,
      });
      return response;
    }
  );
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    // 打包后 __dirname = resources/app.asar/dist，渲染层位于 dist/renderer
    win.loadFile(path.join(__dirname, 'renderer/index.html'));
  }

  /** 关闭窗口：有未保存落子时询问是否保存，否则仅确认是否退出 */
  let handlingClose = false;
  win.on('close', async (e) => {
    if (forceClose) return;
    e.preventDefault();
    if (handlingClose) return;
    handlingClose = true;

    try {
      const dirty = await win.webContents.executeJavaScript(
        'window.__xiangqiIsDirty ? window.__xiangqiIsDirty() : false'
      );
      const data = dirty
        ? await win.webContents.executeJavaScript(
            'window.__xiangqiGetGame ? window.__xiangqiGetGame() : null'
          )
        : null;

      if (dirty && data) {
        const { response } = await dialog.showMessageBox(win, {
          type: 'question',
          buttons: ['保存并退出', '不保存退出', '取消'],
          defaultId: 0,
          cancelId: 2,
          title: '退出中国象棋摆谱',
          message: '当前有未保存的落子，是否保存棋谱？',
          detail: '选择「保存并退出」可将棋谱导出为 JSON 文件。',
        });

        if (response === 2) return; // 取消：保持窗口打开

        if (response === 0) {
          const result = await saveGameJson(win, data);
          if (!result.saved) return; // 取消保存对话框：保持窗口打开
        }
      } else {
        const { response } = await dialog.showMessageBox(win, {
          type: 'question',
          buttons: ['退出', '取消'],
          defaultId: 0,
          cancelId: 1,
          title: '退出中国象棋摆谱',
          message: '确定要退出吗？',
        });
        if (response === 1) return;
      }

      forceClose = true;
      app.quit();
    } catch {
      // 出现异常时也允许退出，避免进程卡住
      forceClose = true;
      app.quit();
    } finally {
      if (!forceClose) handlingClose = false;
    }
  });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  // 关闭窗口后直接退出进程（含 macOS）
  app.quit();
});
