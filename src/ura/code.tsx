// Public entry for the framework. Internals live in ./core/*; this barrel
// assembles the `Ura` object and re-exports the public API. Imported as "ura".
import { e, fr } from "./core/view.js";
import { useState, display } from "./core/view.js";
import { useRef } from "./core/hooks.js";
import { createContext, useContext } from "./core/context.js";
import { createStore, useStore } from "./core/store.js";
import { useForm } from "./core/form.js";
import { Field } from "./core/field.js";
import { api, ApiErr, setApi } from "./core/api.js";
import { useQuery, useMutation, useQueryClient } from "./core/query.js";
import { deepEqual, loadCSS } from "./core/utils.js";
import {
  setRoute,
  getRoute,
  getRouteParams,
  matchRoute,
  Routes,
  useNavigate,
  useParams,
  useRoute,
  useRouteParams,
  useIn,
  useOnNavigate,
  useRefresh,
  useLocation,
  useSearchParams,
  setRoutes,
  setLayout,
  withBase,
  siteBase,
  setKeepAlive,
  normalizePath,
  renderHtml,
  resetRuntime,
} from "./core/router.js";
import { useCookie } from "./core/cookies.js";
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
  useState,
  useRef,
  createContext,
  useContext,
  createStore,
  useStore,
  useForm,
  Field,
  api,
  ApiErr,
  setApi,
  useQuery,
  useMutation,
  useQueryClient,
  Routes,
  deepEqual,
  normalizePath,
  useNavigate,
  useParams,
  useRoute,
  useRouteParams,
  useIn,
  useOnNavigate,
  useRefresh,
  useLocation,
  useSearchParams,
  setRoutes,
  setLayout,
  withBase,
  siteBase,
  setStyles,
  start,
  useCookie,
  useToast,
  setKeepAlive,
  renderHtml,
  resetRuntime,
};

export {
  useState,
  useRef,
  createContext,
  useContext,
  createStore,
  useStore,
  useForm,
  Field,
  api,
  ApiErr,
  setApi,
  useQuery,
  useMutation,
  useQueryClient,
  e,
  fr,
  withBase,
  siteBase,
  useNavigate,
  useParams,
  useRoute,
  useRouteParams,
  useIn,
  useOnNavigate,
  useRefresh,
  useLocation,
  useSearchParams,
  useCookie,
  useToast,
};
export { Ura };
export default Ura;
