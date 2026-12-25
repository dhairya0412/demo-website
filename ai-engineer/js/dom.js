// Small helpers. All text goes in as text, never as HTML.
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class") node.className = value;
    else if (key in node && typeof value !== "string") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

// `code` between backticks becomes <code>.
export function rich(text) {
  return text.split("`").map((part, i) => (i % 2 ? h("code", {}, part) : part)).filter((part) => part !== "");
}

export const p = (text, cls) => h("p", { class: cls }, rich(text));
export const link = (href, text, cls) => h("a", { href, class: cls }, text);
export const button = (text, onclick, cls = "") => h("button", { type: "button", class: cls, onclick }, text);

let timer;
export function notice(text) {
  const box = document.getElementById("notice");
  box.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (box.textContent = ""), 5000);
}

export function progressBar(done, total, label) {
  return h("progress", { max: String(total), value: String(done), "aria-label": label });
}
