/* editor.js - Main editor functionality, UI interactions, and image handling */

const canvasEl = document.getElementById("c");
const canvasWrapper = document.getElementById("canvas-wrapper");
const finalImgEl = document.getElementById("final-img");

let canvas = new fabric.Canvas("c", { preserveObjectStacking: true });

let currentBgUrl = null;
let currentFgUrl = null;
let fgObj = null;

let lastModelURL = "";
let lastTextureURL = "";

let forcedShadowDirection = "auto"; // 'auto'|'front'|'back'|'left'|'right'

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function dataURLtoBlob(dataUrl) {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);
  return new Blob([u8arr], { type: mime });
}

async function safeFetch(url, opts = {}) {
  const r = await fetch(url, opts);

  // try JSON
  try {
    const txt = await r.text();
    try {
      return JSON.parse(txt);
    } catch (e) {
      return { raw: txt };   // return raw string
    }
  } catch (err) {
    throw new Error("Fetch failed: " + err.message);
  }
}

// ============================================================================
// CANVAS MANAGEMENT
// ============================================================================

function resetCanvas() {
  canvas.clear();
  fgObj = null;

  currentBgUrl = null;
  currentFgUrl = null;

  const old = document.getElementById("threeCanvasInFabric");
  if (old) old.remove();

  finalImgEl.style.display = "none";
  finalImgEl.src = "";
}
window.resetCanvas = resetCanvas;

function loadEditor(bgUrl, fgUrl) {
  canvas.clear();

  fabric.Image.fromURL(bgUrl, bg => {
    const sc = Math.min(canvas.width / bg.width, canvas.height / bg.height);

    canvas.setBackgroundImage(bg, canvas.renderAll.bind(canvas), {
      left: canvas.width / 2,
      top: canvas.height / 2,
      originX: "center",
      originY: "center",
      scaleX: sc,
      scaleY: sc,
    });
  });

  fabric.Image.fromURL(fgUrl, img => {
    fgObj = img;

    const maxW = canvas.width * 0.4;
    const maxH = canvas.height * 0.4;
    const sc = Math.min(maxW / img.width, maxH / img.height);

    img.scale(sc);
    img.set({
      left: canvas.width / 2,
      top: canvas.height / 2,
      originX: "center",
      originY: "center",
      hasControls: true,
      hasBorders: true,
      borderColor: "#222",
      cornerColor: "#111",
      cornerStrokeColor: "#fff",
      cornerSize: 15
    });

    canvas.add(img);
    canvas.setActiveObject(img);
    img.setCoords();
    canvas.renderAll();
  });
}

// ============================================================================
// IMAGE UPLOAD & GENERATION
// ============================================================================

async function uploadImages() {
  try {
    const bgFile = document.getElementById("img1").files[0];
    if (!bgFile) return alert("Select background");

    const mode = document.querySelector('input[name="fg_source"]:checked').value;

    if (mode === "file") {
      const fgFile = document.getElementById("img2").files[0];
      if (!fgFile) return alert("Select foreground");

      const f = new FormData();
      f.append("image1", bgFile);
      f.append("image2", fgFile);

      const out = await safeFetch("/upload", { method: "POST", body: f });
      currentBgUrl = out.image1;
      currentFgUrl = out.image2_nobg;

      loadEditor(currentBgUrl, currentFgUrl);
      return;
    }

    const prompt = document.getElementById("fgPrompt").value.trim();
    if (!prompt) return alert("Enter prompt");

    const f1 = new FormData();
    f1.append("image1", bgFile);
    f1.append("image2", bgFile);
    let bgOut = await safeFetch("/upload", { method: "POST", body: f1 });
    currentBgUrl = bgOut.image1;

    const f2 = new FormData();
    f2.append("prompt", prompt);
    f2.append("keep_shadows", document.getElementById("fgShadowChoice").value);

    let fgOut = await safeFetch("/prompt_fg", { method: "POST", body: f2 });
    currentFgUrl = fgOut.fg;

    loadEditor(currentBgUrl, currentFgUrl);
  } catch (err) {
    console.error(err);
    alert("Upload failed");
  }
}
window.uploadImages = uploadImages;

// ============================================================================
// BLENDING
// ============================================================================

async function blendOnly() {
  if (!fgObj) return alert("No FG");

  const w = Math.round(fgObj.getScaledWidth());
  const h = Math.round(fgObj.getScaledHeight());
  const x = Math.round(fgObj.left - w / 2);
  const y = Math.round(fgObj.top - h / 2);

  const f = new FormData();
  f.append("bg", currentBgUrl);
  f.append("fg", currentFgUrl);
  f.append("x", x);
  f.append("y", y);
  f.append("w", w);
  f.append("h", h);
  f.append("canvas_w", canvas.width);
  f.append("canvas_h", canvas.height);

  const out = await safeFetch("/blend", { method: "POST", body: f });

  finalImgEl.src = out.final;
  finalImgEl.style.display = "block";
}
window.blendOnly = blendOnly;

// ============================================================================
// 3D MODEL GENERATION
// ============================================================================

async function generate3DAndUse() {
  if (!currentFgUrl) return alert("Upload FG first");

  const f = new FormData();
  f.append("fg", currentFgUrl);

  const out = await safeFetch("/triposr", { method: "POST", body: f });

  lastModelURL = out.model;
  lastTextureURL = out.texture;

  alert("3D ready → Click 'Place Rotatable 3D'");
}
window.generate3DAndUse = generate3DAndUse;

// ============================================================================
// DOWNLOAD
// ============================================================================

function downloadFinal() {
  if (!finalImgEl.src) return alert("No final image");

  const a = document.createElement("a");
  a.href = finalImgEl.src;
  a.download = "final.png";
  a.click();
}
window.downloadFinal = downloadFinal;

// ============================================================================
// UI HANDLERS
// ============================================================================

function updateShadowSide() {
  const sel = document.getElementById("shadowSide");
  if (!sel) return;
  forcedShadowDirection = sel.value || "auto";
}
window.updateShadowSide = updateShadowSide;

// ============================================================================
// EXPORTS FOR CANVAS.JS
// ============================================================================

window.editorState = {
  canvas,
  currentBgUrl: () => currentBgUrl,
  currentFgUrl: () => currentFgUrl,
  fgObj: () => fgObj,
  lastModelURL: () => lastModelURL,
  lastTextureURL: () => lastTextureURL,
  forcedShadowDirection: () => forcedShadowDirection,
  canvasWrapper,
  finalImgEl
};