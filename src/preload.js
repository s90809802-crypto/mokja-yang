const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pet', {
  init: () => ipcRenderer.invoke('pet:init'),
  moveTo: (x, y) => ipcRenderer.send('pet:move', x, y),
  setClickThrough: (ignore) => ipcRenderer.send('pet:click-through', ignore),
  hide: () => ipcRenderer.send('pet:hide'),
  onState: (cb) => ipcRenderer.on('pet:state', (_e, s) => cb(s)),
});
