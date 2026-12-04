#!/usr/bin/env python3
"""ForeveR9 NumWorks Shop: page generator and local server.

  python build.py          build once
  python build.py serve    local server, rebuilds when a page is loaded
  python build.py setup    optional: keep a local copy of eadk.o (the browser fetches it by itself otherwise)
"""
import hashlib, html, io, json, os, re, sys, tarfile, time, urllib.request, webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote

ROOT = Path(__file__).resolve().parent
APPS, PAGES, DB = ROOT / "apps", ROOT / "pages", ROOT / "data" / "shop.json"
EADK = ROOT / "assets" / "vendor" / "eadk.o"
HOME = "https://forever9repo.github.io/"
CATEGORIES = ["Games", "Math", "Science", "Tools", "Other"]
IMAGES = (".png", ".jpg", ".jpeg", ".gif", ".webp")

esc = lambda s: html.escape(str(s), quote=True)


def load_db():
    # A broken file stops the build instead of silently resetting the counters.
    return json.loads(DB.read_text("utf-8")) if DB.exists() else {}


def save(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_text("utf-8") != text:
        path.write_text(text, "utf-8")


def find(folder, stem, exts):
    for f in sorted((APPS / folder).glob("*")):
        if f.stem.lower() == stem.lower() and f.suffix.lower() in exts:
            return f"apps/{folder}/{quote(f.name)}"
    return None


def block(old, key, default):
    """Keeps what you wrote between <!--KEY--> and <!--/KEY--> in an existing page."""
    m = re.search(rf"<!--{key}-->(.*?)<!--/{key}-->", old, re.S)
    return m.group(1) if m else default


def scan():
    for d in (APPS, APPS / "icons", APPS / "banners", APPS / "data", APPS / "info", PAGES):
        d.mkdir(parents=True, exist_ok=True)
    db, apps, used = load_db(), [], set()
    for f in sorted(APPS.iterdir()):
        if not f.is_file() or f.suffix.lower() != ".nwa":
            continue
        slug = re.sub(r"[^a-z0-9]+", "-", f.stem.lower()).strip("-") or "app"
        while slug in used:
            slug += "-2"
        used.add(slug)
        digest = hashlib.sha256(f.read_bytes()).hexdigest()
        e = db.setdefault(slug, {"downloads": 0})
        if e.get("hash") != digest:
            e["event"] = "update" if "hash" in e else "new"
            e["hash"], e["date"] = digest, int(time.time())
        page = PAGES / f"{slug}.html"
        old = page.read_text("utf-8") if page.exists() else ""
        title = block(old, "TITLE", esc(f.stem.replace("_", " ")))
        category = block(old, "CATEGORY", "Other").strip() or "Other"
        desc = block(old, "DESCRIPTION", "\n<p>No description yet.</p>\n")
        # optional apps/info/<name>.json: {"title": "...", "category": "Games", "description": "..."} wins over the page
        jf = APPS / "info" / f"{f.stem}.json"
        if jf.exists():
            info = json.loads(jf.read_text("utf-8"))
            if info.get("title"):
                title = esc(info["title"])
            if info.get("category"):
                category = esc(info["category"])
            if info.get("description"):
                d = str(info["description"]).strip()
                desc = "\n" + (d if d.startswith("<") else "".join(f"<p>{esc(x)}</p>" for x in d.split("\n") if x.strip())) + "\n"
        data = find("data", f.stem, (".bin", ".dat"))
        apps.append({
            "slug": slug, "title": html.unescape(re.sub(r"<[^>]+>", "", title)).strip() or f.stem,
            "titleHtml": title, "category": html.unescape(category), "desc": desc,
            "file": f"apps/{quote(f.name)}", "data": data, "size": f.stat().st_size,
            "icon": find("icons", f.stem, IMAGES), "banner": find("banners", f.stem, IMAGES),
            "date": e["date"], "event": e["event"], "downloads": e["downloads"],
        })
    save(DB, json.dumps(db, indent=2))
    return apps


def layout(title, root, apps, categories, body, active):
    top = sorted(apps, key=lambda a: (-a["downloads"], a["title"].lower()))[:20]
    toplinks = " - ".join(f'<a href="{root}pages/{a["slug"]}.html">{esc(a["title"])}</a>' for a in top)
    tabs = "".join(
        f'<a data-cat="{esc(c)}" class="{"on" if c == active else ""}" href="{root}index.html#{quote(c)}">{esc(c.lower())}</a>'
        for c in ["All"] + categories)
    releases = [{"slug": a["slug"], "title": a["title"], "date": a["date"], "event": a["event"]}
                for a in sorted(apps, key=lambda a: -a["date"])[:15]]
    payload = json.dumps({"root": root, "releases": releases}).replace("<", "\\u003c")
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<link rel="stylesheet" href="{root}assets/style.css">
</head>
<body>
<nav id="topbar"><b>TOP DOWNLOADS &#9660;</b><span><a href="{root}index.html">HOME</a> | {toplinks}</span></nav>
<header>
  <a href="{root}index.html"><img id="logo" src="{root}assets/logo.png" alt="ForeveR9 NumWorks Shop"></a>
  <div id="account">
    <a href="{HOME}">&#8592; ForeveR9</a> |
    <button id="lang" type="button" aria-label="Language">FR</button> |
    <button id="bell" type="button" aria-label="Release notifications">&#9993; <i id="badge" hidden></i></button> |
    <a href="{HOME}"><b>forever9repo.github.io</b></a>
    <div id="notifs" hidden></div>
  </div>
</header>
<div id="tabs">{tabs}</div>
<div id="wrap">
<main>
{body}
</main>
<aside>
  <input id="search" type="search" placeholder="search">
  <button class="big" id="connect" type="button" data-i18n="connect">Connect your NumWorks</button>
  <a class="big" href="{HOME}" data-i18n="back">Back to ForeveR9</a>
  <section class="box">
    <h2>NumWorks Shop</h2>
    <h3 data-i18n="welcome">Welcome to the ForeveR9 NumWorks Shop!</h3>
    <p data-i18n="intro">Apps for your NumWorks graphing calculator, installed from your computer over USB.</p>
    <h4 data-i18n="how">How to install:</h4>
    <ol>
      <li data-i18n="s1"><b>Use Chrome or Edge</b> on a computer.</li>
      <li data-i18n="s2"><b>Plug in</b> your calculator and unlock it.</li>
      <li data-i18n="s3"><b>Click Install</b> on an app and pick your NumWorks.</li>
    </ol>
    <p class="small" data-i18n="multi"></p>
    <p class="small" data-i18n="own"></p>
    <p class="small" data-i18n="note">Official Epsilon 16 or later. N0100 is not supported. Installed apps are kept.</p>
  </section>
  <section class="box">
    <div class="bar" data-i18n="calcBar">Calculator</div>
    <p id="status" role="status" data-kind="off">Not connected.</p>
    <progress id="progress" max="1" value="0" hidden></progress>
    <p id="space" class="small" hidden></p>
    <ul id="installed"></ul>
    <button type="button" id="own" class="link" data-i18n="ownBtn">Install my own .nwa file&hellip;</button>
    <input type="file" id="ownInput" accept=".nwa,.bin,.dat" multiple hidden>
  </section>
  <p class="small">USB installer code from <a href="https://github.com/SkyExploreWasTaken/nwa-installer">Nwa Toolkit</a>
  (<a href="{root}LICENSE">GPL-3.0</a>). Not affiliated with NumWorks.</p>
</aside>
</div>
<div id="cart" hidden>
  <span id="cartCount"></span>
  <button type="button" id="cartInstall" data-i18n="cartInstall">Install selection</button>
  <button type="button" id="cartClear" class="ghost" data-i18n="cartClear">Clear</button>
</div>
<div id="drop" hidden><div data-i18n="drop">Drop your .nwa file(s) here</div></div>
<script>window.SHOP = {payload};</script>
<script type="module" src="{root}assets/shop.js"></script>
</body>
</html>
"""


def row(a, rank, root):
    page = f'{root}pages/{a["slug"]}.html'
    icon = f'<img src="{root}{a["icon"]}" alt="">' if a["icon"] else "<span>&#9776;</span>"
    data = f' data-extra="{root}{a["data"]}"' if a["data"] else ""
    return f"""<article class="post" data-cat="{esc(a["category"])}" data-title="{esc(a["title"].lower())}">
  <label class="pickbox"><input type="checkbox" class="pick" aria-label="select"></label>
  <span class="rank">{rank}</span>
  <span class="score" title="downloads">&#8595;<b data-count="{a["slug"]}">{a["downloads"]}</b></span>
  <a class="icon" href="{page}">{icon}</a>
  <div>
    <p class="title"><a href="{page}">{esc(a["title"])}</a> <small>({esc(a["category"].lower())})</small> <em class="tag"></em></p>
    <p class="meta"><span data-i18n="{"updated" if a["event"] == "update" else "released"}">{"updated" if a["event"] == "update" else "released"}</span> <time data-t="{a["date"]}"></time> &middot; {max(1, round(a["size"] / 1024))} KB</p>
    <p class="actions">
      <button type="button" class="install" data-slug="{a["slug"]}" data-name="{esc(a["title"])}" data-nwa="{root}{a["file"]}" data-size="{a["size"]}"{data} data-i18n="install">install</button>
      <a class="dl" data-slug="{a["slug"]}" href="{root}{a["file"]}" download data-i18n="download">download</a>
      <a href="{page}" data-i18n="details">details</a>
    </p>
  </div>
</article>"""


def build():
    apps = scan()
    categories = CATEGORIES + sorted({a["category"] for a in apps} - set(CATEGORIES))
    newest = sorted(apps, key=lambda a: -a["date"])
    rows = "\n".join(row(a, i, "") for i, a in enumerate(newest, 1))
    body = (f'<div class="bar" id="heading">All apps</div>\n<div class="box list">{rows}'
            '<p id="empty" hidden>No apps here yet.</p></div>')
    save(ROOT / "index.html", layout("ForeveR9 NumWorks Shop", "", apps, categories, body, "All"))
    for a in apps:
        banner = f'<img class="banner" src="../{a["banner"]}" alt="">' if a["banner"] else ""
        body = f"""<div class="bar"><!--TITLE-->{a["titleHtml"]}<!--/TITLE--></div>
<div class="box list">
{banner}
{row(a, 1, "../")}
<div class="desc">
<!-- Edit the title above, the category and the description below. They are kept on every rebuild. -->
<!--DESCRIPTION-->{a["desc"]}<!--/DESCRIPTION-->
</div>
<p class="cat">Category: <!--CATEGORY-->{esc(a["category"])}<!--/CATEGORY--></p>
</div>"""
        save(PAGES / f'{a["slug"]}.html',
             layout(f'{a["title"]} - ForeveR9 NumWorks Shop', "../", apps, categories, body, a["category"]))
    return apps


def setup():
    """eadk.o belongs to NumWorks: it is taken from their public npm package, on your PC."""
    def get(url):
        with urllib.request.urlopen(url, timeout=60) as r:
            return r.read()
    meta = json.loads(get("https://registry.npmjs.org/nwlink/latest"))
    with tarfile.open(fileobj=io.BytesIO(get(meta["dist"]["tarball"])), mode="r:gz") as tar:
        js = tar.extractfile("package/dist/index.js").read().decode("utf-8")
    m = re.search(r'exports=\{type:"Buffer",data:\[(127,69,76,70,[0-9,]+)\]\}', js)
    if not m:
        sys.exit("eadk.o was not found in nwlink " + meta.get("version", "?"))
    EADK.write_bytes(bytes(int(n) for n in m.group(1).split(",")))
    print("OK:", EADK)


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".wasm": "application/wasm", ".nwa": "application/octet-stream"}

    def do_GET(self):
        path = unquote(self.path.split("?")[0])
        if path.endswith((".html", "/")):
            try:
                build()
            except Exception as e:
                print("Build failed:", e)
        super().do_GET()

    def do_POST(self):
        m = re.fullmatch(r"/api/download/([a-z0-9-]+)", self.path)
        db = load_db()
        # The custom header blocks other websites from adding to your counters.
        if not m or m.group(1) not in db or self.headers.get("X-Shop") != "1":
            return self.send_error(404)
        db[m.group(1)]["downloads"] += 1
        save(DB, json.dumps(db, indent=2))
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def serve(port=8642):
    build()
    # One request at a time would stall the browser; counters are only written on clicks.
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    url = f"http://localhost:{port}/"
    print("Shop running at", url, "(Ctrl+C to stop)")
    if "--no-browser" not in sys.argv:
        webbrowser.open(url)
    server.serve_forever()


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else "build"
    if command == "setup":
        setup()
    elif command == "serve":
        if not EADK.exists():
            try:
                setup()
            except Exception as e:
                print("Could not pre-download eadk.o (", e, "). Not a problem: the browser fetches it by itself the first time you install.")
        serve()
    else:
        print(len(build()), "app(s) built")
