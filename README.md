# ForeveR9 NumWorks Shop

## Start
1. Install Python 3 (python.org, tick "Add to PATH").
2. Double-click `start.bat` (Mac/Linux: `python3 build.py serve`).
3. The shop opens at http://localhost:8642/ . Use Chrome or Edge.

Nothing else to install. The first time someone installs an app, the browser fetches NumWorks' `eadk.o`
by itself (from the public `nwlink` npm package) and keeps it in its cache, so this also works online.

## For visitors
- Plug in the calculator, click **install** (pick "NumWorks" once: later visits reconnect by themselves).
- Several apps: tick them, then **Install selection** (one single USB write).
- Your own `.nwa` (+ `.bin` if needed): drop it anywhere on the page.
- The page is in French or English (button top right), the list shows which apps are already installed,
  and errors say what to do.

## Publish an app (GitHub Actions, nothing to run yourself)
One-time: repo **Settings -> Pages -> Source: GitHub Actions**.

Then, for each app, push these files (same name for all of them):

    apps/snake.nwa            the app
    apps/icons/snake.png      icon (optional)
    apps/banners/snake.png    banner (optional)
    apps/data/snake.bin       external data, only if the app needs it
    apps/info/snake.json      title / category / description (optional)

`apps/info/snake.json`:

    {"title": "Snake", "category": "Games", "description": "My snake game.\nSecond paragraph."}

Categories: Games, Math, Science, Tools, Other (a new name creates a new tab). Keep the title identical to
the app's name on the calculator so the "already installed" mark works. Without a json file the page says
"No description yet" and the category is Other.

On every push to `main` the action (`.github/workflows/publish.yml`) runs `build.py`, commits the generated
`index.html`, `pages/` and `data/shop.json` back to the repo, and deploys the site. Update an app = replace its
`.nwa` and push. Follow it in the repo's **Actions** tab.

Notes:
- Download counts only count when you run the shop on your own PC; online they stay frozen.
- Never publish `assets/vendor/eadk.o` (NumWorks' property): it is in `.gitignore` and removed from the site;
  visitors' browsers download it themselves.
- Local test (optional): `python3 build.py serve`, or `start.bat` on Windows.

## License
`assets/lib/` and `assets/vendor/ld.*`, `objcopy.*` come from
https://github.com/SkyExploreWasTaken/nwa-installer (commit 71ab430) and GNU binutils, GPL-3.0-or-later.
`assets/shop.js` is GPL-3.0-or-later too. Keep the LICENSE file.
