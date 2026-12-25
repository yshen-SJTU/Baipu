import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  /** 弹出系统保存对话框，把棋谱 JSON 写入文件 */
  saveGameJson: (data: unknown, suggestedName?: string) =>
    ipcRenderer.invoke('save-game-json', data, suggestedName),
  /** 弹出系统确认对话框，返回按钮索引 */
  confirmDialog: (options: { message: string; detail?: string; buttons: string[] }) =>
    ipcRenderer.invoke('confirm-dialog', options),
});
