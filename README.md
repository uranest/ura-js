<p align="center">
  <img src="./src/assets/logo.png" alt="UraJS" width="120">
</p>

<h1 align="center">UraJS</h1>

<p align="center">
  A small reactive UI framework built from scratch — JSX, a tiny runtime,
  directory-based routing, and real DOM nodes.
</p>

<p align="center">
  <img src="./docs/hero.png" alt="The UraJS demo" width="820">
</p>

---

UraJS is a single-page application framework written from the ground up. It has
its own JSX runtime (no React), a reactive `useState` hook, real DOM rendering,
file-system routing, server-side rendering, live reload in development, and a
static build that deploys behind any web server. Pages and components can be
written in `.tsx`, `.ts`, `.jsx`, or `.js` — the default starter pages are TypeScript.

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Project structure](#project-structure)
- [Imports](#imports)
- [Routing](#routing)
- [Pages and components](#pages-and-components)
- [State](#state)
- [Hooks](#hooks)
- [Navigation](#navigation)
- [Query params and cookies](#query-params-and-cookies)
- [i18n](#i18n)
- [UI kit](#ui-kit)
- [Toaster](#toaster)
- [Forms, context, and stores](#forms-context-and-stores)
- [Testing](#testing)
- [Directives](#directives)
- [Keep-alive](#keep-alive)
- [Data fetching](#data-fetching)
- [CLI](#cli)
- [Configuration](#configuration)
- [Styling](#styling)
- [Build and deploy](#build-and-deploy)
- [License](#license)

## Features

- Own JSX runtime with the `Ura.e` / `Ura.fr` pragma — `Ura.e` returns real DOM nodes.
- Reactive `useState` hook with per-instance re-renders.
- Page logic goes through hooks: `useState`, `useForm`, `useContext`, `useStore`, `useQuery`, and the rest of the hook table.
- Directory-based routing, including dynamic `:param` segments.
- Directives on `Ura`: `Ura.if` / `Ura.elif` / `Ura.else`, `Ura.loop`, `Ura.exec`, `Ura.server`.
- Opt-in `keep-alive` so a route keeps its state when you navigate away and back.
- A built-in toaster: `useToast()` shows a short message above the page.
- Server-side rendering: the first HTML already contains the page, then the browser hydrates it.
- A small data layer: `useQuery` / `useMutation` and `useApi()` from `"ura"`.
- i18n through `useI18n()`, with French default and English catalogs, nested keys, and `localStorage` for the language only.
- HttpOnly sessions: `api` sends cookies with `credentials: "include"`. JS never reads the session token.
- Lazy route modules, plus `import()` for a heavy screen library.
- A themeable UI kit in `src/ura/ui`, with one `theme.css` token file.
- Live-reloading dev server and a static build.

## Demo

The starter ships one home page. The stage on that page is the live runtime.

| Page | Story | Shows |
| --- | --- | --- |
| `/home` | Meet UraJS | `useState`, conditions, keyed loops, navigation, reveal-on-scroll via `exec` |

## Quick start

```bash
git clone https://github.com/mohammedhrima/UraJS.git
cd UraJS
npm install
npm start
```

The dev server runs on `http://localhost:17000` with live reload. Edit anything
in `src/` and the browser updates.

```bash
npm run build            # static site in out/ (plus a docker/ setup)
npm run build -- --optimize   # bundle and minify into out/app.js
```

## Imports

`@/` points at `src/`. Use it instead of climbing with `../`:

```tsx
import { useQuery } from "ura";
import Navbar from "@/components/Navbar";
import { Button } from "@/ura/ui/kit";
```

Relative imports still work. Keep the `.js` suffix, same as other UraJS imports.

## Project structure

```
src/
  pages/        directory routes (each folder with a page file is a route)
    home/page.tsx
  components/   reusable components
  i18n/         FR and EN catalogs
  ura/          the framework runtime, kit, useForm, and Field
  assets/       static files copied as-is
  layout.css    page layout
scripts/        the CLI (dev, build, route, comp, config, reset)
.ura/           config.json + the generated entry (main.js) — kept out of src/
```

You normally only touch `src/pages`, `src/components`, and `src/i18n`. The CLI
writes the HTML shell. The `.ura/` folder holds your `config.json` and an
auto-generated `main.js` — you never edit `main.js`, and it is git-ignored.

## Routing

Routing is directory based. A folder under `src/pages` that contains a
`page.{tsx,ts,jsx,js}` file becomes a route:

```
src/pages/home/page.tsx         ->  /home
src/pages/posts/:slug/page.tsx  ->  /posts/:slug
```

- A `:param` folder becomes a dynamic segment. Its value arrives as a prop:

  ```tsx
  function Post(props) {
    return <h1>Reading: {props.slug}</h1>;
  }
  export default Post;
  ```

- The folder path is the route. Rename or move the folder to change the URL.
- The `defaultRoute` in `.ura/config.json` is served at `/`.
- Any unmatched URL renders the built-in 404 page. Override it by creating
  `src/pages/404/page.tsx` — that page then handles every unmatched URL.

Generate a route from the CLI instead of creating files by hand:

```bash
npm run route reads/:slug
```

## Pages and components

A component is a function that returns JSX. Children are passed as the second
argument.

```tsx
import Ura from "ura";

function Card(props, children) {
  return (
    <section className="card">
      <h3>{props.title}</h3>
      <div>{children}</div>
    </section>
  );
}

export default Card;
```

A **page** exports the component as its default. Optional metadata is a named
export:

```tsx
function Home() {
  return <h1>Home</h1>;
}

export const title = "UraJS — Home"; // document.title; string or (props) => string
export const keepAlive = true;       // keep this page's state across navigation
export default Home;
```

`title` may be a function for dynamic routes, e.g.
`export const title = (props) => "Post: " + props.slug`. A bare
`export default Home` also works when you do not need metadata.

The JSX pragma is `Ura.e`, so a file that uses JSX needs `Ura` in scope. In
`.tsx`/`.ts` files import it explicitly (`import Ura from "ura"`); in `.jsx`/`.js`
files the build injects it automatically.

Element props mirror the DOM: event handlers are `on<event>` (`onclick`, `oninput`, …), `style`
takes an object (`style={{ color: "red" }}`), and classes use `className`. `onhover` is a
convenience that wires both `mouseover` and `mouseout`.

## State

`useState(initial)` returns an object. Read with `value`, update with `set` —
the component re-renders.

```tsx
import Ura, { useState } from "ura";

function Counter() {
  const { value, set } = useState(0);

  return (
    <button onclick={() => set(value() + 1)}>
      Clicked {value()} times
    </button>
  );
}

export default Counter;
```

Each component instance has its own state, and nested component state survives
parent re-renders.

## Hooks

UraJS keeps page logic in hooks. Keep a page-only helper in the page file.
Call a hook in the component body, in the same order on every render. A hook
returns an object, so the component reads it with `const { ... } = useSomething()`.

| Hook | Gives you |
| --- | --- |
| `useState(initial)` | `{ value, set }` for local state. |
| `useRef(initial)` | `{ ref }` with `ref.current`. |
| `useNavigate()` | `{ navigate }`. |
| `useRefresh()` | `{ refresh }`. |
| `useRoute()` | `{ path }`. |
| `useLocation()` | `{ path, search, href }`. |
| `useRouteParams()` | `{ params }` for `:id` segments. |
| `useIn(path)` | `{ match }`. |
| `useOnNavigate(cb)` | `{ stop }`. |
| `useParams()` / `useSearchParams()` | `{ value, set }` for `?key=`. |
| `useCookie(name)` | `{ value, set, remove }` for non-session prefs. |
| `useI18n()` | `{ t, lang, setLang }`. Default `fr`. `lang` is a getter. |
| `useApi()` | `{ get, post, put, patch, del, upload, error }`. |
| `useToast()` | `{ toast }`. |
| `useForm(fields)` | `{ form, values, errors, set, submit, reset }`. Each field has `type`, `value()`, and `set`. |
| `Field` | Binds one form field. Types: text, email, password, number, checkbox, select, date, textarea, file. |
| `useApi().upload(path, form)` | POST a `FormData` body. The browser sets the multipart boundary. |
| `useContext(ctx)` | `{ value }`. |
| `useStore(store)` | `{ state, set }`, or `{ value }` with a selector. |
| `useQuery` / `useMutation` / `useQueryClient` | Data loading. `data`, `error`, and `loading` are getters. |

```tsx
import Ura, { useState, useToast } from "ura";

function Save() {
  const { value: busy } = useState(false);
  const { toast } = useToast();

  return (
    <button onclick={() => toast(busy() ? "Saving" : "Saved")}>
      Save
    </button>
  );
}
```

## Navigation

```tsx
import { useNavigate } from "ura";

function Menu() {
  const { navigate } = useNavigate();
  return <button onclick={() => navigate("/home")}>Home</button>;
}
```

- `useNavigate()` returns `{ navigate }`. Passing `params` to `navigate(path, params?)`
  appends them as a query string.
- `useIn(path)` returns `{ match }`.
- `useOnNavigate(cb)` runs `cb` on every navigation.
- `useRoute()` returns `{ path }`. `useRouteParams()` returns `{ params }`.
- `useRefresh()` returns `{ refresh }`.

## Query params and cookies

```tsx
import Ura, { useParams } from "ura";

function Search() {
  const { value: params, set: setQuery } = useParams();
  const q = params().q || "";
  return <button onclick={() => setQuery("q", "hello")}>{q}</button>;
}
```

`useCookie` is for non-session preferences. A session cookie stays HttpOnly. The browser sends it on `api` calls (`credentials: "include"`). JS never reads or writes the session token.

```tsx
import { useCookie } from "ura";

function ThemePref() {
  const { value: theme, set: setTheme } = useCookie("theme");
  return <button onclick={() => setTheme("dark")}>{theme() || "light"}</button>;
}
```

## i18n

Page logic goes through `useI18n()`. Catalogs load once at boot with `setMessages`.

```tsx
import { useI18n } from "ura";

function Title() {
  const { t, lang, setLang } = useI18n();
  return <button onclick={() => setLang(lang() === "fr" ? "en" : "fr")}>{t("nav.home")}</button>;
}
```

French is the default. Nested keys work (`nav.home`). A missing key returns the key. Only the language code is stored in `localStorage`. `document.documentElement.lang` follows the active language.

The starter loads `src/i18n/fr.ts` and `src/i18n/en.ts` from the generated entry. Keep both catalogs complete: every key in one file exists in the other.

## UI kit

```tsx
import { Button, Card, Modal } from "@/ura/ui/kit";
```

Kit components live in `src/ura/ui/kit.tsx`. Theme tokens live in `src/ura/ui/styles/theme.css`. Set `data-theme="light"` or `data-density="compact"` on the document to change the look. Scrollbars follow `--ura-scroll-size`, `--ura-scroll-thumb`, and `--ura-scroll-track`. The generated HTML shell links those stylesheets in `<head>`, so the first paint is already styled.

## Toaster

```tsx
import Ura, { useToast } from "ura";

function Save() {
  const { toast } = useToast();
  return <button onclick={() => toast("Saved")}>Save</button>;
}
```

`useToast()` returns `{ toast }`. The toast shows one message at the bottom right. A new call replaces the current message. The toast hides after a few seconds, or when it is clicked. Pass an empty string to hide it immediately. The runtime mounts the toast once, so a route change leaves it in place.

The toast uses a React-style `style` object.

## Forms, context, and stores

```tsx
import Ura, { Field, createContext, createStore, useContext, useForm, useStore } from "ura";

const Theme = createContext("light");
const session = createStore({ name: "guest" });

function Account() {
  const { value: theme } = useContext(Theme);
  const { state, set } = useStore(session);
  const { form, submit, errors } = useForm({
    email: { type: "email", value: "", required: true },
  });

  return (
    <Theme value="dark">
      <form onsubmit={submit((values) => set({ name: values.email }))}>
        <Field of={form.email} />
        <span>{errors().email || state().name || theme}</span>
        <button type="submit">Save</button>
      </form>
    </Theme>
  );
}
```

Use a store for app-wide state. Use context only for a value that belongs to one subtree. `useStore(store, select)` returns `{ value }`.

Derived values are normal expressions. After-DOM work belongs in `<exec>`, not in an effect hook.

## Testing

```bash
npm test       # headless clicks in linkedom
npm run test:ui
```

Put tests in `tests/`. A page test receives a small driver:

```ts
export default async function test(page) {
  await page.open("/home");
  await page.click(".live-count .btn:not(.ghost)");
  await page.see("4");
}
```

`page` can `open`, `click`, `fill`, `text`, and `see`. `npm test` runs those clicks in linkedom, with no browser window. `npm run test:ui` opens one Chrome window and drives the same tests through the DevTools protocol. Files named `*.runtime.test.ts` always run headlessly.

## Directives

**Conditionals** — `Ura.if`, optional `Ura.elif`, optional `Ura.else`:

```tsx
<Ura.if cond={score() >= 90}>Excellent</Ura.if>
<Ura.elif cond={score() >= 50}>Passing</Ura.elif>
<Ura.else>Needs work</Ura.else>
```

**Loops** — `Ura.loop` takes an array on `on` and a render function as its child:

```tsx
<Ura.loop on={items()}>
  {(item, index) => <li key={item.id}>{item.label}</li>}
</Ura.loop>
```

**Side effects** — `Ura.exec` runs a function after the surrounding markup is in the DOM. If that function returns another function, Ura calls it before the next run and when the component leaves:

```tsx
<Ura.exec call={() => {
  document.title = "UraJS";
  const id = setInterval(() => {}, 1000);
  return () => clearInterval(id);
}} />
```

**Server islands** — markup inside `Ura.server` renders on the server and stays HTML on the client:

```tsx
<Ura.server>
  <p>Rendered on the server</p>
</Ura.server>
```

**Fragments** group siblings without a wrapper element:

```tsx
<>
  <span>one</span>
  <span>two</span>
</>
```

## Keep-alive

By default a route is rebuilt each time you navigate to it, so its state resets.
Export `keepAlive = true` from the page to cache the instance (state, DOM, and
scroll) and resume it when you return:

```tsx
function Editor() {
  /* ... */
}

export const keepAlive = true;
export default Editor;
```

Keep-alive is opt-in per page, and the cache is LRU-bounded. Dynamic routes are
cached per full path, so `/posts/a` and `/posts/b` keep their own state
independently.

## Data fetching

A minimal data layer lives in the runtime. `useApi` and the query hooks are exported from `"ura"`.

```tsx
import Ura, { useApi, useQuery, useMutation } from "ura";

function Users() {
  const { get, post } = useApi();
  const { data, loading, error, refetch } = useQuery("users", () =>
    get("/api/users"),
  );

  const create = useMutation((user) => post("/api/users", user));

  return (
    <div>
      <Ura.if cond={loading()}>Loading...</Ura.if>
      <button onclick={() => create.mutate({ name: "Sam" })}>Add</button>
      <button onclick={refetch}>Reload</button>
    </div>
  );
}
```

- `useQuery(key, fetcher)` returns `{ data, error, loading, refetch }`. Read `data()`, `error()`, and `loading()`. The result is cached by key.
- `useMutation(fn)` returns `{ data, error, loading, mutate }`, with the same getters.
- `useApi()` is the page-facing `fetch` helper: `get`, `post`, `put`, `patch`, `del`, `upload`. Failed responses throw `ApiErr`.
- API calls send cookies with `credentials: "include"` so an HttpOnly session stays in the browser.
- `setApi({ base, credentials })` sets the API root. The base may be a string or a function. `credentials` may be `"include"` or `"same-origin"`.

## CLI

| Command | Description |
| --- | --- |
| `npm start` | Dev server with live reload on the configured port. |
| `npm run build` | Static build into `out/` plus a `docker/` setup. |
| `npm run build -- --optimize` | Bundle and minify the client into `out/app.js`. |
| `npm run route <path>` | Scaffold a page route (supports nesting and `:param`). |
| `npm run comp <Name>` | Scaffold a component (`route/Name` for a page-local one). |
| `npm run config` | Interactive project configuration. |
| `npm run reset` | Reset generated state. |
| `npm run clear` | Empty `out/` on Windows and Linux. |
| `npm run typecheck` | Type-check the CLI scripts. |
| `npm test` | Run UI click tests headlessly. |
| `npm run test:ui` | Run the same click tests in one Chrome window. |

## Configuration

`.ura/config.json`:

| Key | Values | Meaning |
| --- | --- | --- |
| `typescript` | `enable` / `disable` | Scaffold new files as `.tsx`/`.ts` or `.jsx`/`.js`. |
| `dirRouting` | `enable` / `disable` | Generate routes from the `src/pages` tree. |
| `defaultRoute` | route name | The page served at `/`. |
| `styling` | `CSS` / `SCSS` / `Tailwind CSS` | Styling pipeline. |
| `port` | number | Dev server port. |

Run `npm run config` to set these through prompts.

## Styling

Plain CSS works out of the box (`src/layout.css` plus kit CSS). Theme tokens live
in `src/ura/ui/styles/theme.css`, including the kit scrollbar. The CLI writes
stylesheet links into the HTML shell so CSS loads with the document. SCSS is
compiled when `styling` is `SCSS`, and Tailwind is wired up when `styling` is
`Tailwind CSS`.

## Build and deploy

`npm run build` writes a static site to `out/`: transpiled ES modules, an
import map that resolves `ura`, your assets, and prerendered HTML for each
static route. Pages load with `import()` when the route opens. With `--optimize`,
the client is bundled and minified into `out/app.js` plus split chunks, and the
import map is dropped. Prerender runs before that bundle step.

The build also generates a `docker/` folder with a `Dockerfile`, `nginx.conf`,
`docker-compose.yml`, and `Makefile` that serve `out/` as static files:

```bash
cd docker
make        # docker compose up --build -d
```

Because the output is static, you can also host `out/` on any static host or CDN.

## License

MIT — see `LICENSE`. Built by Mohammed Hrima.

## Ura

- Compiler: [uranest/ura](https://github.com/uranest/ura)
- Site: [uranest.github.io/website](https://uranest.github.io/website)
- Repos: [github.com/uranest](https://github.com/uranest)
