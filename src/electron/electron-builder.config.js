// electron-builder.config.js: the electron-builder config for one desktop build (conventions electron.md E7, E8).
// An unpacked `dir` target, asar, unsigned on both systems, no native rebuild, no exe editing (so no Wine on a Mac).
//
//   builderConfig({ appId, productName, copyright, electronVersion, electronDist, out, icon }) -> a fresh config object
//     (electron-builder changes what it is given, so make one per build). projectDir is the app folder
//     src/build/electron-app.mjs staged under os.tmpdir(), so `files` is relative to it: the shell, the single file
//     and the package.json written there, nothing else (no node_modules, no source).
//     electronDist: a folder holding Electron's release zip for the version (the ~/Library/Caches/electron copy), or
//     undefined to let electron-builder fetch it. icon: the 1024 PNG `<command> build icon` writes; electron-builder
//     makes the .icns and .ico from it.

export const APP_FILES = Object.freeze(['main.js', 'window-state.js', 'app/index.html', 'icon.png', 'package.json']);

export function builderConfig(o) {
  return {
    // FIXED FOREVER once a desktop build is public (E4): macOS and Windows know the app by appId (desktop.appId), and
    // productName (desktop.appName) names the data folder that holds the save. Change either after release and the
    // next version is a different app with an empty save.
    appId: o.appId,
    productName: o.productName,
    ...(o.copyright ? { copyright: o.copyright } : {}),
    electronVersion: o.electronVersion,
    ...(o.electronDist ? { electronDist: o.electronDist } : {}),
    directories: { output: o.out },
    files: [...APP_FILES],
    asar: true,
    npmRebuild: false,
    nodeGypRebuild: false,
    buildDependenciesFromSource: false,
    compression: 'normal',
    mac: {
      target: [{ target: 'dir' }],
      category: 'public.app-category.games',
      icon: o.icon,
      identity: null,               // unsigned on purpose (E8)
      hardenedRuntime: false,
      gatekeeperAssess: false,
      // no LSUIElement: a normal windowed app with a Dock icon (E6)
    },
    win: {
      target: [{ target: 'dir' }],
      icon: o.icon,
      signAndEditExecutable: false, // no exe editing or signing: nothing to run under Wine on a Mac
    },
  };
}
