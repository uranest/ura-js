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
its own JSX runtime (no React), a reactive `State` hook, real DOM rendering,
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
- [Toaster](#toaster)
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
- Reactive `State` hook with per-instance re-renders.
- Page logic goes through hooks: `State`, `useNavigate`, `useToast`, `useQuery`.
- Directory-based routing, including dynamic `:param` segments.
- Directives as tags: `ura-if` / `ura-elif` / `ura-else`, `ura-loop`, `exec`.
- Opt-in `keep-alive` so a route keeps its state when you navigate away and back.
- A built-in toaster: `useToast()` shows a short message above the page.
- Server-side rendering: the first HTML already contains the page, then the browser hydrates it.
- A small data layer: `useQuery` / `useMutation` and an `api` fetch helper.
- Live-reloading dev server and a static build.

## Demo

The starter ships one home page. The stage on that page is the live runtime.

| Page | Story | Shows |
| --- | --- | --- |
| `/home` | Meet UraJS | `State`, conditions, keyed loops, navigation, reveal-on-scroll via `exec` |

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
import { useQuery } from "@/services/query.js";
import Navbar from "@/components/Navbar.js";
```

Relative imports still work. Keep the `.js` suffix, same as other UraJS imports.

## Project structure

```
src/
  pages/        directory routes (each folder with a page file is a route)
    home/page.tsx
  components/   reusable components
  services/     app code: api helper, data hooks, plain data
  ura/          the framework runtime (code.tsx, types.ts, utils.ts)
  assets/       static files copied as-is
  index.html    HTML shell (mounts into <div id="root">)
  layout.css    global styles
scripts/        the CLI (dev, build, route, comp, config, reset)
.ura/           config.json + the generated entry (main.js) — kept out of src/
```

You normally only touch `src/pages`, `src/components`, and `src/services`. The
`.ura/` folder holds your `config.json` and an auto-generated `main.js` (the entry
that imports every page) — you never edit `main.js`, and it is git-ignored.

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

`State(initial)` returns a getter and a setter. Read with the getter, update
with the setter — the component re-renders.

```tsx
import Ura, { State } from "ura";

function Counter() {
  const [count, setCount] = State(0);

  return (
    <button onclick={() => setCount(count() + 1)}>
      Clicked {count()} times
    </button>
  );
}

export default Counter;
```

Each component instance has its own state, and nested component state survives
parent re-renders.

## Hooks

UraJS keeps page logic in hooks. Call a hook in the component body, in the same
order on every render. The hook returns the values and functions that the
component uses.

| Hook | Gives you |
| --- | --- |
| `State(initial)` | A getter and a setter for local state. |
| `useNavigate()` | `navigate(path, params?)`. |
| `useToast()` | `toast(text)` for a short message. |
| `useQuery` / `useMutation` | Data loading from `src/services/query`. |

```tsx
import Ura, { State, useToast } from "ura";

function Save() {
  const [busy, setBusy] = State(false);
  const toast = useToast();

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
  const navigate = useNavigate();
  return <button onclick={() => navigate("/home")}>Home</button>;
}
```

- `useNavigate()` returns a `navigate(path, params?)` function. Passing `params`
  appends them as a query string.
- `navigate` is also available directly: `import { navigate } from "ura"`.
- `In(path)` returns whether a path is the current route (useful for active nav
  links): `import { In } from "ura"`.
- `onNavigate(cb)` registers a callback that runs on every navigation;
  `getCurrentRoute()` returns the current path and `getRouteParams()` the matched `:params`.

## Query params and cookies

```tsx
import { getParams, setQuery } from "ura";

const q = getParams().q || "";       // read ?q=...
setQuery("q", "hello");              // set ?q=hello (null to remove)
```

```tsx
import Ura from "ura";

Ura.setCookie("token", "abc", 7);    // value, days (default 365)
Ura.getCookie("token");              // "abc" | null
Ura.rmCookie("token");
```

## Toaster

```tsx
import Ura, { useToast } from "ura";

function Save() {
  const toast = useToast();
  return <button onclick={() => toast("Saved")}>Save</button>;
}
```

`useToast()` returns `toast(text)`. The toast shows one message at the bottom right. A new call replaces the current message. The toast hides after a few seconds, or when it is clicked. Pass an empty string to hide it immediately. The runtime mounts the toast once, so a route change leaves it in place.

Style `.ura-toast` to match the app.

## Directives

**Conditionals** — `ura-if`, optional `ura-elif`, optional `ura-else`:

```tsx
<ura-if cond={score() >= 90}>Excellent</ura-if>
<ura-elif cond={score() >= 50}>Passing</ura-elif>
<ura-else>Needs work</ura-else>
```

**Loops** — `ura-loop` takes an array on `on` and a render function as its child:

```tsx
<ura-loop on={items()}>
  {(item, index) => <li key={item.id}>{item.label}</li>}
</ura-loop>
```

**Side effects** — `exec` runs a function after the surrounding markup is in the DOM:

```tsx
<exec call={() => (document.title = "UraJS")} />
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

A minimal data layer lives in `src/services`.

```tsx
import Ura, { State } from "ura";
import { useQuery, useMutation } from "@/services/query.js";
import api from "@/services/api.js";

function Users() {
  const { data, loading, error, refetch } = useQuery("users", () =>
    api.get("/api/users"),
  );

  const create = useMutation((user) => api.post("/api/users", user));

  return (
    <div>
      <ura-if cond={loading()}>Loading...</ura-if>
      <button onclick={() => create.mutate({ name: "Sam" })}>Add</button>
      <button onclick={refetch}>Reload</button>
    </div>
  );
}
```

- `useQuery(key, fetcher)` returns `{ data, error, loading, refetch }`, caches by
  key, and revalidates in the background.
- `useMutation(fn)` returns `{ data, error, loading, mutate }`.
- `api` is a small `fetch` wrapper: `get`, `post`, `put`, `patch`, `del`.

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
| `npm run clear` | Remove the `out/` directory. |
| `npm run typecheck` | Type-check the CLI scripts. |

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

Plain CSS works out of the box (`src/layout.css` plus any `.css` colocated with a
page or component). SCSS is compiled when `styling` is `SCSS`, and Tailwind is
wired up when `styling` is `Tailwind CSS`.

## Build and deploy

`npm run build` writes a static site to `out/`: transpiled ES modules, an
import map that resolves `ura`, your assets, and prerendered HTML for each
static route. With `--optimize`, the client is bundled and minified into
`out/app.js` and the import map is dropped.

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
