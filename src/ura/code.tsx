// Public entry for the framework. Internals live in ./core/*; this barrel
// assembles the `Ura` object and re-exports the public API. Imported as "ura".
import { e, fr } from "./core/view.js";
import { State, display } from "./core/view.js";
import { deepEqual, loadCSS } from "./core/utils.js";
import {
  setRoute,
  getRoute,
  getRouteParams,
  matchRoute,
  Routes,
  refresh,
  navigate,
  useNavigate,
  setRoutes,
  setLayout,
  withBase,
  siteBase,
  In,
  getParams,
  setQuery,
  getCurrentRoute,
  setKeepAlive,
  onNavigate,
  normalizePath,
  renderHtml,
  resetRuntime,
} from "./core/router.js";
import { getCookie, setCookie, rmCookie } from "./core/cookies.js";
import { useToast } from "./core/toast.js";
import { sync, setStyles, start } from "./core/live.js";

const Ura = {
  e,
  fr,
  setRoute,
  getRoute,
  getRouteParams,
  matchRoute,
  display,
  sync,
  loadCSS,
  State,
  Routes,
  deepEqual,
  normalizePath,
  refresh,
  navigate,
  useNavigate,
  setRoutes,
  setLayout,
  withBase,
  siteBase,
  setStyles,
  In,
  start,
  getCookie,
  setCookie,
  rmCookie,
  useToast,
  onNavigate,
  getParams,
  setQuery,
  getCurrentRoute,
  setKeepAlive,
  renderHtml,
  resetRuntime,
};

export {
  State,
  e,
  fr,
  navigate,
  refresh,
  withBase,
  siteBase,
  useNavigate,
  getParams,
  getRouteParams,
  setQuery,
  getCurrentRoute,
  In,
  setKeepAlive,
  onNavigate,
  getCookie,
  setCookie,
  rmCookie,
  useToast,
};
export { Ura };
export default Ura;
