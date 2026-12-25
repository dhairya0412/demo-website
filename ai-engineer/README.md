# AI Engineer Dashboard

Learn Python for AI, agents and automation. Python runs inside the page.
No login, no server code, no API key. Progress stays in your browser.

## Start it

Open a terminal in this folder:

```bash
python -m http.server 8000
```

Then open http://localhost:8000 in your browser. Stop it with Ctrl+C.

## If it does not start

- Do not open `index.html` with a double click. It needs the small server above.
- `python` not found: try `py -m http.server 8000` on Windows, or `python3` on Mac and Linux.
- Port in use: use another number, such as `8001`. Progress is saved per address, so export a backup first.
- Still stuck on "The app has not started" on Windows: some programs change how Windows labels `.js` files, and the browser then refuses them. Start the server with this command instead:

```bash
python -c "import http.server as h; h.SimpleHTTPRequestHandler.extensions_map.update({'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}); h.test(h.SimpleHTTPRequestHandler, port=8000)"
```

## Check the lessons

```bash
python scripts/validate.py
```

It runs every example, question, solution and blank starter. It needs Python 3.10 or newer, and Pydantic: `python -m pip install pydantic`.

## Host it on GitHub Pages

Push this folder to a repository. In the repository, open Settings, then Pages, and choose your branch.
All paths are relative, so it also works in a subfolder.

## Backup

Progress is saved in one browser on one device. Use the Backup page to export and import it.

## Libraries in `vendor/`

Pyodide 314.0.8 (MPL-2.0), Pydantic 2.12.5 and its parts (MIT, typing_extensions PSF-2.0), CodeMirror 6 (MIT), Atkinson Hyperlegible fonts (OFL-1.1). Licences are next to the files.
