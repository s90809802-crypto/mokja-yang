const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pet', {
  init: () => ipcRenderer.invoke('pet:init'),
  moveTo: (x, y) => ipcRenderer.send('pet:move', x, y),
  setClickThrough: (ignore) => ipcRenderer.send('pet:click-through', ignore),
  hide: () => ipcRenderer.send('pet:hide'),
  onState: (cb) => ipcRenderer.on('pet:state', (_e, s) => cb(s)),
  onContent: (cb) => ipcRenderer.on('pet:content', (_e, c) => cb(c)),
  onUpdate: (cb) => ipcRenderer.on('pet:update', (_e, u) => cb(u)),
  openDownload: () => ipcRenderer.send('pet:open-download'),
  focus: () => ipcRenderer.send('pet:focus'),
  setCostume: (key) => ipcRenderer.send('pet:set-costume', key),
  onIdle: (cb) => ipcRenderer.on('pet:idle', (_e, a) => cb(a)),
});
