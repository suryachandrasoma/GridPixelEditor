import React, { useEffect, useRef } from "react";



const STORAGE_KEY = "gpe_pixel_matrix";

function createEmptyMatrix(n, fill = "#FFFFFF") {
  const m = new Array(n);
  for (let i = 0; i < n; i++) {
    m[i] = new Array(n).fill(fill);
  }
  return m;
}

export default function CanvasGrid({ gridSize, color, showGuides }) {
  const canvasRef = useRef(null);
  const matrixRef = useRef(createEmptyMatrix(gridSize));
  const isDrawingRef = useRef(false);
  const hoverCellRef = useRef({ x: -1, y: -1 });
  const cellSizeRef = useRef(20); // pixels per cell; tuned in resize
  const devicePixelRatioRef = useRef(window.devicePixelRatio || 1);

  // Initialize matrix when gridSize changes (attempt to preserve old map if possible)
  useEffect(() => {
    const old = matrixRef.current;
    const n = gridSize;
    const newM = createEmptyMatrix(n);
    for (let r = 0; r < Math.min(old.length, n); r++) {
      for (let c = 0; c < Math.min(old[0].length, n); c++) {
        newM[r][c] = old[r][c];
      }
    }
    matrixRef.current = newM;
    drawAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridSize]);

  // Redraw when color or showGuides change? only guides affect drawing
  useEffect(() => {
    drawAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGuides]);

  // Setup canvas & event handlers
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let resizeObserver;

    function resizeCanvasToDisplaySize() {
      // choose canvas size to fit container while keeping square aspect ratio
      const parent = canvas.parentElement;
      if (!parent) return;
      const style = getComputedStyle(parent);
      const w = Math.floor(parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
      const h = Math.floor(window.innerHeight * 0.62); // allow a reasonable height
      const size = Math.min(w, h);
      const dpr = window.devicePixelRatio || 1;
      devicePixelRatioRef.current = dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);

      // compute cell size in device pixels
      cellSizeRef.current = Math.floor((canvas.width) / gridSize);
      if (cellSizeRef.current < 4) {
        cellSizeRef.current = Math.max(4, Math.floor(canvas.width / gridSize));
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // scale drawing to css pixels
    }

    resizeCanvasToDisplaySize();
    drawAll();

    function getMousePos(evt) {
      const rect = canvas.getBoundingClientRect();
      const x = evt.clientX - rect.left;
      const y = evt.clientY - rect.top;
      return { x, y };
    }

    function getCellFromMouse(e) {
      const pos = getMousePos(e);
      const canvasCssWidth = canvas.clientWidth;
      const canvasCssHeight = canvas.clientHeight;
      const cssCell = canvasCssWidth / gridSize;
      const cellX = Math.floor(pos.x / cssCell);
      const cellY = Math.floor(pos.y / cssCell);
      return { cellX: clamp(cellX, 0, gridSize - 1), cellY: clamp(cellY, 0, gridSize - 1) };
    }

    function clamp(v, lo, hi) {
      if (v < lo) return lo;
      if (v > hi) return hi;
      return v;
    }

    function handlePointerDown(e) {
      isDrawingRef.current = true;
      const { cellX, cellY } = getCellFromMouse(e);
      paintCell(cellX, cellY, color);
    }
    function handlePointerUp() {
      isDrawingRef.current = false;
    }
    function handlePointerMove(e) {
      const { cellX, cellY } = getCellFromMouse(e);
      const prev = hoverCellRef.current;
      if (prev.x !== cellX || prev.y !== cellY) {
        hoverCellRef.current = { x: cellX, y: cellY };
        drawAll(); // cheap for small grids; still OK up to moderate sizes
      }
      if (isDrawingRef.current) {
        paintCell(cellX, cellY, color);
      }
    }

    // Support touch
    function handleTouchStart(e) {
      e.preventDefault();
      const touch = e.touches[0];
      handlePointerDown({ clientX: touch.clientX, clientY: touch.clientY });
    }
    function handleTouchMove(e) {
      e.preventDefault();
      const touch = e.touches[0];
      handlePointerMove({ clientX: touch.clientX, clientY: touch.clientY });
    }
    function handleTouchEnd() {
      handlePointerUp();
    }

    canvas.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);
    canvas.addEventListener("pointermove", handlePointerMove);

    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
    canvas.addEventListener("touchend", handleTouchEnd);

    // Buttons in App - bind actions
    const resetBtn = document.getElementById("reset");
    const exportBtn = document.getElementById("export");
    const saveBtn = document.getElementById("save");
    const loadBtn = document.getElementById("load");
    if (resetBtn) resetBtn.onclick = resetMatrix;
    if (exportBtn) exportBtn.onclick = exportPNG;
    if (saveBtn) saveToLocal;
    if (saveBtn) saveBtn.onclick = saveToLocal;
    if (loadBtn) loadFromLocal;
    if (loadBtn) loadBtn.onclick = loadFromLocal;

    // handle resize observer
    try {
      resizeObserver = new ResizeObserver(() => {
        resizeCanvasToDisplaySize();
        drawAll();
      });
      resizeObserver.observe(canvas.parentElement);
      window.addEventListener("resize", () => {
        resizeCanvasToDisplaySize();
        drawAll();
      });
    } catch (err) {
      // ResizeObserver not available, fallback
      window.addEventListener("resize", () => {
        resizeCanvasToDisplaySize();
        drawAll();
      });
    }

    // cleanup
    return () => {
      canvas.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleTouchEnd);
      if (resizeObserver && resizeObserver.disconnect) resizeObserver.disconnect();
      if (resetBtn) resetBtn.onclick = null;
      if (exportBtn) exportBtn.onclick = null;
      if (saveBtn) saveBtn.onclick = null;
      if (loadBtn) loadBtn.onclick = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridSize, color, showGuides]);

  // Helper: draw full canvas from matrixRef
  function drawAll() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    // clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Use CSS pixel coords for drawing consistency
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    const n = gridSize;
    const cellCss = cssWidth / n;

    // draw cells
    const matrix = matrixRef.current;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const col = matrix[r][c] || "#FFFFFF";
        ctx.fillStyle = col;
        ctx.fillRect(c * cellCss, r * cellCss, cellCss, cellCss);
      }
    }

    // draw guides if requested
    if (showGuides) {
      ctx.strokeStyle = "rgba(0,0,0,0.08)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= n; i++) {
        const pos = i * cellCss;
        // horizontal
        ctx.beginPath();
        ctx.moveTo(0, pos + 0.5);
        ctx.lineTo(cssWidth, pos + 0.5);
        ctx.stroke();
        // vertical
        ctx.beginPath();
        ctx.moveTo(pos + 0.5, 0);
        ctx.lineTo(pos + 0.5, cssWidth);
        ctx.stroke();
      }
    }

    // hover highlight
    const hover = hoverCellRef.current;
    if (hover.x >= 0 && hover.y >= 0) {
      ctx.fillStyle = "rgba(0,0,0,0.06)";
      ctx.fillRect(hover.x * cellCss, hover.y * cellCss, cellCss, cellCss);
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 1;
      ctx.strokeRect(hover.x * cellCss + 0.5, hover.y * cellCss + 0.5, cellCss - 1, cellCss - 1);
    }
  }

  function paintCell(cx, cy, col) {
    const n = gridSize;
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return;
    const matrix = matrixRef.current;
    const prev = matrix[cy][cx];
    if (prev === col) return; // no change
    matrix[cy][cx] = col;
    drawCell(cx, cy, col);
  }

  function drawCell(cx, cy, col) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cssWidth = canvas.clientWidth;
    const cellCss = cssWidth / gridSize;
    ctx.fillStyle = col;
    ctx.fillRect(cx * cellCss, cy * cellCss, cellCss, cellCss);
    if (showGuides) {
      ctx.strokeStyle = "rgba(0,0,0,0.08)";
      ctx.lineWidth = 1;
      ctx.strokeRect(cx * cellCss + 0.5, cy * cellCss + 0.5, cellCss - 1, cellCss - 1);
    }
  }

  function resetMatrix() {
    matrixRef.current = createEmptyMatrix(gridSize);
    hoverCellRef.current = { x: -1, y: -1 };
    drawAll();
    // remove saved
    localStorage.removeItem(STORAGE_KEY);
  }

  function exportPNG() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // create a temp canvas with same CSS size but scale for better quality
    const cssSize = canvas.clientWidth;
    const out = document.createElement("canvas");
    const scale = 2; // export at 2x
    out.width = cssSize * scale;
    out.height = cssSize * scale;
    const octx = out.getContext("2d");
    // paint white background
    octx.fillStyle = "#FFFFFF";
    octx.fillRect(0, 0, out.width, out.height);

    // draw each cell scaled
    const n = gridSize;
    const cellOut = out.width / n;
    const m = matrixRef.current;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        octx.fillStyle = m[r][c] || "#FFFFFF";
        octx.fillRect(c * cellOut, r * cellOut, cellOut, cellOut);
      }
    }
    const url = out.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `pixel-art-${n}x${n}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function saveToLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(matrixRef.current));
      alert("Saved to localStorage");
    } catch (err) {
      alert("Save failed: " + err.message);
    }
  }

  function loadFromLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        alert("No saved grid found in localStorage");
        return;
      }
      const parsed = JSON.parse(raw);
      // simple validation
      if (!Array.isArray(parsed)) throw new Error("Invalid data");
      matrixRef.current = parsed;
      drawAll();
      alert("Loaded from localStorage");
    } catch (err) {
      alert("Load failed: " + err.message);
    }
  }

  // On initial mount, try to load saved matrix
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          matrixRef.current = parsed;
          drawAll();
        }
      } catch (err) {
        // ignore parse errors
      }
    } else {
      matrixRef.current = createEmptyMatrix(gridSize);
      drawAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // expose paint on drag via window listeners for color change (so App color updates apply)
  useEffect(() => {
    // when color changes, future paints use updated prop; no extra work
    // but we can re-draw hover to keep UX consistent
    drawAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);

  return (
    <div className="canvas-wrap">
      <canvas ref={canvasRef} className="pixel-canvas" />
      <div className="legend">
        <p>Tip: Click & drag to paint. Use Eraser to clear color. Export saves PNG.</p>
      </div>
    </div>
  );
}
