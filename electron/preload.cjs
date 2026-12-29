const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('draftDesktop', {
  isDesktop: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
  },
  minimize: () => ipcRenderer.send('draft-win:minimize'),
  toggleMaximize: () => ipcRenderer.send('draft-win:maximize'),
  close: () => ipcRenderer.send('draft-win:close'),
  isMaximized: () => ipcRenderer.invoke('draft-win:is-maximized'),
  onMaximizedChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, isMax) => callback(Boolean(isMax));
    ipcRenderer.on('draft-win:maximized-changed', handler);
    return () => ipcRenderer.removeListener('draft-win:maximized-changed', handler);
  },
  openFolder: () => ipcRenderer.invoke('draft-fs:open-folder'),
  saveFile: (payload) => ipcRenderer.invoke('draft-fs:save-file', payload),
});
