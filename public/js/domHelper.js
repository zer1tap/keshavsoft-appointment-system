/**
 * Wrapper around @keshavsoft/json-to-tag for declarative JSON-to-DOM rendering.
 * Dynamically imports KeshavSoft's json-to-tag from /vendor/json-to-tag
 * and provides a compatible fallback if the module entry path differs.
 */
let keshavBuilder = null;

async function initJsonToTag() {
  try {
    const mod = await import("/vendor/json-to-tag/index.js");
    keshavBuilder = mod.buildSpecElement || mod.default || null;
  } catch {
    keshavBuilder = null;
  }
}

await initJsonToTag();

export function renderSpec(spec) {
  if (typeof keshavBuilder === "function") {
    try {
      return keshavBuilder({ inSpec: spec });
    } catch {
      // Fallback below if spec uses custom browser event handlers
    }
  }
  return buildFallbackElement(spec);
}

function buildFallbackElement(spec) {
  const el = document.createElement(spec.tagName || "div");
  if (spec.classList) {
    el.className = Array.isArray(spec.classList) ? spec.classList.join(" ") : spec.classList;
  }
  if (spec.textContent !== undefined) {
    el.textContent = spec.textContent;
  }
  if (spec.attributes) {
    for (const [k, v] of Object.entries(spec.attributes)) {
      el.setAttribute(k, v);
    }
  }
  if (Array.isArray(spec.children)) {
    for (const child of spec.children) {
      el.appendChild(renderSpec(child));
    }
  }
  return el;
}
