import {
  installFiltering,
  mountColumnFilters,
  uninstallFiltering,
  unmountColumnFilters,
} from "./modules/columnFilters";
import { initLocale } from "./utils/locale";
import { createZToolkit } from "./utils/ztoolkit";

async function onStartup() {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);

  initLocale();
  installFiltering();

  await Promise.all(
    Zotero.getMainWindows().map((win) => onMainWindowLoad(win)),
  );

  // Mark initialized as true to confirm plugin loading status
  // outside of the plugin (e.g. scaffold testing process)
  addon.data.initialized = true;
}

async function onMainWindowLoad(win: _ZoteroTypes.MainWindow): Promise<void> {
  addon.data.ztoolkit = createZToolkit();
  await mountColumnFilters(win);
}

async function onMainWindowUnload(win: Window): Promise<void> {
  unmountColumnFilters(win);
}

async function onShutdown(): Promise<void> {
  // Plugin disabled, removed or hot-reloaded while Zotero keeps running
  await uninstallFiltering();
  ztoolkit.unregisterAll();
  addon.data.alive = false;
  // @ts-expect-error - Plugin instance is not typed
  delete Zotero[addon.data.config.addonInstance];
}

// Hooks only dispatch; the real work lives in src/modules.

export default {
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
};
