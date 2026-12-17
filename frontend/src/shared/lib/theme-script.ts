import { THEME_STORAGE_KEY } from "../model/session";

export function getThemeInitScript(
  storageKey: string = THEME_STORAGE_KEY,
): string {
  const serializedKey = JSON.stringify(storageKey);
  return `(function(){try{var t=window.localStorage.getItem(${serializedKey});if(t==="dark"){document.documentElement.dataset.theme="dark";}else{delete document.documentElement.dataset.theme;}}catch(_e){}})();`;
}

export const THEME_INIT_SCRIPT = getThemeInitScript();
