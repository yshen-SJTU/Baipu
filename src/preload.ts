import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // 后续可扩展文件读写等 IPC
});
