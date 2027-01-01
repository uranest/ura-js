import Ura, { useI18n, useScroll, useState, useToast } from "ura";
import Navbar from "@/components/Navbar";
import CodeBlock from "@/components/CodeBlock";
import { Button, DataTable, Drawer, Icon, Modal, Tabs } from "@/ura/ui/kit";

const startCode = `npm install
npm start
npm run build`;

const stageCode = `function LiveStage() {
  const { value: nodes, set: setNodes } = useState(seed);
  const patch = (id) =>
    setNodes(nodes().map((node) =>
      node.id === id ? { ...node, n: node.n + 1 } : node,
    ));
  return nodes().map((node) => (
    <button key={node.id} onclick={() => patch(node.id)}>
      {node.n}
    </button>
  ));
}`;

const stateCode = `function KeepMeter() {
  const { value: kept, set: setKept } = useState(1);
  return (
    <button onclick={() => setKept(kept() + 1)}>
      {kept()}
    </button>
  );
}`;

const seed = [
  { id: "hero", key: "home.nodeHero", n: 1 },
  { id: "list", key: "home.nodeList", n: 0 },
  { id: "ssr", key: "home.nodeSsr", n: 0 },
  { id: "keep", key: "home.nodeKeep", n: 0 },
];

function serverNote() {
  return Ura.t("home.ssrNote");
}

function LiveStage(props: any) {
  const { t } = useI18n();
  const nodes = props.nodes;
  const picked = props.picked;
  const last = props.last;
  const hot = props.hot;
  const current = () => nodes().find((node: any) => node.id === picked()) || nodes()[0];

  return (
    <section class={`live-count stage is-lit${props.flare() ? " is-flare" : ""}`}>
      <header class="stage-bar">
        <span class="code-dots" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </span>
        <strong>localhost:17000/home</strong>
        <span class="stage-live">
          <span class="live-dot"></span>
          {t("home.liveRuntime")}
        </span>
      </header>

      <div class="stage-body">
        <div class="stage-tree" aria-label={t("home.treeLabel")}>
          <p class="stage-kicker">{t("home.treeLabel")}</p>
          <Ura.loop on={nodes()}>
            {(node: any) => (
              <button
                type="button"
                key={node.id}
                class={`patch-tile${picked() === node.id ? " is-picked" : ""}${hot() === node.id ? " is-hot" : ""}`}
                onclick={() => props.patch(node.id)}
              >
                <span class="tile-key">#{node.id}</span>
                <span class="tile-name">{t(node.key)}</span>
                <strong class={picked() === node.id ? "tile-n big" : "tile-n"}>{node.n}</strong>
              </button>
            )}
          </Ura.loop>
        </div>

        <div class="stage-preview">
          <p class="stage-kicker">{t("home.previewLabel")}</p>
          <article class={`preview-card${hot() === picked() ? " is-hot" : ""}`}>
            <span>{current() ? t(current().key) : ""}</span>
            <strong class="tile-n big">{current() ? current().n : 0}</strong>
            <em>#{picked()}</em>
          </article>
          <p class="stage-hint">
            {last()
              ? `${t("home.lastPatch")} ${t(last().key)} · ${last().from} → ${last().to}`
              : t("home.stageHint")}
          </p>
          <Button class="patch-run" onclick={() => props.patch(picked())}>
            {t("home.patchNode")}
          </Button>
        </div>
      </div>

      <footer class="stage-log">
        <span>{t("home.patchLog")}</span>
        <code>
          {last()
            ? `patch(#${picked()})  ${last().from} → ${last().to}`
            : t("home.idleLog")}
        </code>
        <span class="stage-nodes">
          {nodes().length} {t("home.nodes")}
        </span>
      </footer>
    </section>
  );
}

function Home() {
  const { t } = useI18n();
  const { toast } = useToast();
  const { to } = useScroll({ smooth: true, offset: 88, block: "start" });
  const { value: open, set: setOpen } = useState(false);
  const { value: drawer, set: setDrawer } = useState(false);
  const { value: tab, set: setTab } = useState("state");
  const { value: kept, set: setKept } = useState(1);
  const { value: nodes, set: setNodes } = useState(seed);
  const { value: picked, set: setPicked } = useState("hero");
  const { value: last, set: setLast } = useState(null as any);
  const { value: hot, set: setHot } = useState("");
  const { value: seq, set: setSeq } = useState(5);
  const { value: flare, set: setFlare } = useState(false);

  const patch = (id: string) => {
    const current = nodes().find((node: any) => node.id === id) || nodes()[0];
    if (!current) return;
    setPicked(current.id);
    setLast({ key: current.key, from: current.n, to: current.n + 1 });
    setNodes(nodes().map((node: any) => (node.id === current.id ? { ...node, n: node.n + 1 } : node)));
    setHot(current.id);
    setTimeout(() => setHot(""), 700);
  };

  const shuffle = () => setNodes([...nodes()].reverse());
  const addNode = () => {
    const id = "n" + seq();
    setSeq(seq() + 1);
    setNodes([...nodes(), { id, key: "home.nodeExtra", n: 0 }]);
    setPicked(id);
  };
  const dropNode = () => {
    if (nodes().length <= 2) {
      setNodes(seed);
      setPicked("hero");
      return;
    }
    const next = nodes().slice(0, -1);
    setNodes(next);
    if (!next.some((node: any) => node.id === picked())) setPicked(next[0].id);
  };

  const runLive = () => {
    patch(picked());
    setFlare(true);
    to(".live-count", { block: "nearest" });
    setTimeout(() => setFlare(false), 900);
  };

  return (
    <div class="page">
      <Navbar />
      <main class="home">
        <section class="hero">
          <div class="hero-copy">
            <p class="kicker">{t("home.pill")}</p>
            <h1>
              <span>{t("home.accent")}</span>
              <span class="line">{t("home.titleLine2")}</span>
              <em>{t("home.titleLine3")}</em>
            </h1>
            <p class="lede">{t("home.lede")}</p>
            <div class="cta">
              <Button size="lg" onclick={() => to("#start")}>
                {t("home.getStarted")}
              </Button>
              <Button size="lg" variant="outline" onclick={runLive}>
                {t("home.seeLive")}
              </Button>
            </div>
            <Ura.server>
              <p class="ssr-note" data-i18n="home.ssrNote">
                {serverNote()}
              </p>
            </Ura.server>
          </div>
          <LiveStage
            nodes={nodes}
            picked={picked}
            last={last}
            hot={hot}
            flare={flare}
            patch={patch}
          />
        </section>

        <div class="spec-strip" aria-hidden="true">
          <span>{t("home.specDom")}</span>
          <span>{t("home.specPatch")}</span>
          <span>{t("home.specSsr")}</span>
          <span>{t("home.specKeep")}</span>
        </div>

        <section class="pipeline">
          <article class="feature">
            <header>
              <Icon name="Layers" />
              <h2>{t("home.trustRealDom")}</h2>
            </header>
            <p>{t("home.trustRealDomBody")}</p>
            <div class="dom-rail">
              <Ura.loop on={nodes()}>
                {(node: any) => (
                  <article class="dom-node" key={node.id}>
                    <strong>
                      {t(node.key)} · {node.n}
                    </strong>
                  </article>
                )}
              </Ura.loop>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onclick={() => {
                setTab("lists");
                to(".workbench");
              }}
            >
              {t("home.tryLists")}
            </Button>
          </article>
          <article class="feature">
            <header>
              <Icon name="Server" />
              <h2>{t("home.trustSsr")}</h2>
            </header>
            <p>{t("home.trustSsrBody")}</p>
            <pre class="mini-html">{`<h1>Real DOM</h1>
<p>${t("home.ssrNote")}</p>`}</pre>
            <em>{t("home.ssrBadge")}</em>
          </article>
          <article class="feature">
            <header>
              <Icon name="Zap" />
              <h2>{t("home.trustKeep")}</h2>
            </header>
            <p>{t("home.trustKeepBody")}</p>
            <div class="keep-meter">
              <strong>{kept()}</strong>
              <Button variant="soft" size="sm" onclick={() => setKept(kept() + 1)}>
                {t("home.keepTick")}
              </Button>
            </div>
          </article>
        </section>

        <section class="workbench">
          <div class="section-head">
            <p class="kicker">{t("home.workbenchKicker")}</p>
            <h2>{t("home.workbench")}</h2>
            <p>{t("home.workbenchBody")}</p>
          </div>
          <Tabs
            value={tab()}
            onChange={setTab}
            items={[
              {
                id: "state",
                label: t("home.tabState"),
                panel: () => (
                  <div class="panel-split">
                    <div class="panel-copy">
                      <p>{t("home.frameBody")}</p>
                      <strong class="panel-stat">{kept()}</strong>
                      <span>{t("home.keepBadge")}</span>
                      <Button variant="soft" size="sm" onclick={() => setKept(kept() + 1)}>
                        {t("home.keepTick")}
                      </Button>
                    </div>
                    <pre class="panel-code">{stateCode}</pre>
                  </div>
                ),
              },
              {
                id: "lists",
                label: t("home.tabLists"),
                panel: () => (
                  <div class="panel-copy">
                    <p>{t("home.listsBody")}</p>
                    <div class="node-list">
                      <Ura.loop on={nodes()}>
                        {(node: any) => (
                          <article class="node-row" key={node.id}>
                            <code>#{node.id}</code>
                            <strong>
                              {t(node.key)} · {node.n}
                            </strong>
                          </article>
                        )}
                      </Ura.loop>
                    </div>
                    <div class="cta">
                      <Button variant="soft" size="sm" onclick={shuffle}>
                        {t("home.shuffle")}
                      </Button>
                      <Button variant="outline" size="sm" onclick={addNode}>
                        {t("home.addNode")}
                      </Button>
                      <Button variant="ghost" size="sm" onclick={dropNode}>
                        {nodes().length > 2 ? t("home.dropChip") : t("home.resetChips")}
                      </Button>
                    </div>
                  </div>
                ),
              },
              {
                id: "kit",
                label: t("home.tabKit"),
                panel: () => (
                  <div class="kit-panel">
                    <p>{t("home.kitBody")}</p>
                    <DataTable
                      search={t("home.tableFilter")}
                      prev={t("home.tablePrev")}
                      next={t("home.tableNext")}
                      columns={[
                        { key: "name", label: t("home.tableName") },
                        { key: "role", label: t("home.tableRole") },
                      ]}
                      rows={[
                        { id: "1", name: "Ada", role: "Runtime" },
                        { id: "2", name: "Lin", role: "Router" },
                        { id: "3", name: "Sam", role: "SSR" },
                      ]}
                    />
                    <div class="cta">
                      <Button variant="outline" onclick={() => setOpen(true)}>
                        {t("home.openModal")}
                      </Button>
                      <Button variant="soft" onclick={() => setDrawer(true)}>
                        {t("home.openDrawer")}
                      </Button>
                    </div>
                  </div>
                ),
              },
              {
                id: "code",
                label: t("home.tabCode"),
                panel: () => <CodeBlock kind="code" label="LiveStage.tsx" code={stageCode} />,
              },
            ]}
          />
        </section>

        <section class="start" id="start">
          <div class="start-grid">
            <div class="section-head">
              <p class="kicker">{t("home.startKicker")}</p>
              <h2>{t("home.startTitle")}</h2>
              <p>{t("home.startBody")}</p>
            </div>
            <CodeBlock kind="term" label={t("code.terminal")} code={startCode} />
          </div>
        </section>

        <footer>
          <span class="brand-mark" aria-hidden="true"></span>
          <p>
            {t("home.builtBy")} · {t("home.realDom")}
          </p>
        </footer>
      </main>

      <Modal open={open()} onClose={() => setOpen(false)}>
        <h2>{t("home.modalTitle")}</h2>
        <p>{t("home.modalBody")}</p>
        <Button
          onclick={() => {
            toast(t("home.toastSaved"));
            setOpen(false);
          }}
        >
          {t("home.closeModal")}
        </Button>
      </Modal>

      <Drawer open={drawer()} onClose={() => setDrawer(false)}>
        <h2>{t("home.drawerTitle")}</h2>
        <p>{t("home.drawerBody")}</p>
        <Button onclick={() => setDrawer(false)}>{t("home.closeModal")}</Button>
      </Drawer>
    </div>
  );
}

export const title = "UraJS";
export const keepAlive = true;
export default Home;
