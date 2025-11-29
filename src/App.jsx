import React, { useState, useEffect } from "react";
import CanvasGrid from "./components/CanvasGrid";

export default function App() {
  const [gridSize, setGridSize] = useState(() => {
    const saved = localStorage.getItem("gpe_gridSize");
    return saved ? Number(saved) : 20;
  });
  const [currentColor, setCurrentColor] = useState(() => {
    return localStorage.getItem("gpe_color") || "#000000";
  });
  const [showGuides, setShowGuides] = useState(true);

  useEffect(() => {
    localStorage.setItem("gpe_gridSize", gridSize);
  }, [gridSize]);

  useEffect(() => {
    localStorage.setItem("gpe_color", currentColor);
  }, [currentColor]);

  return (
    <div className="app">
      <header>
        <h1>Grid / Matrix Pixel Editor</h1>
        <p className="subtitle">React + HTML Canvas — draw pixel art, export as PNG</p>
      </header>

      <main>
        <section className="controls">
          <div className="control-row">
            <label>Grid Size: <strong>{gridSize} × {gridSize}</strong></label>
            <input
              type="range"
              min="8"
              max="100"
              value={gridSize}
              onChange={(e) => setGridSize(Number(e.target.value))}
            />
          </div>

          <div className="control-row">
            <label>Color:</label>
            <input
              type="color"
              value={currentColor}
              onChange={(e) => setCurrentColor(e.target.value)}
            />
            <button id="erase" onClick={() => setCurrentColor("#FFFFFF")}>Eraser</button>
            <label className="small">
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              Show grid lines
            </label>
          </div>

          <div className="control-row">
            <button id="reset">Reset Grid</button>
            <button id="export">Export PNG</button>
            <button id="save">Save to Local</button>
            <button id="load">Load from Local</button>
          </div>
        </section>

        <section className="canvas-area">
          <CanvasGrid
            gridSize={gridSize}
            color={currentColor}
            showGuides={showGuides}
          />
        </section>
      </main>

      <footer>
        <small>Built for Lumel-style assignments — Canvas + React grid</small>
      </footer>
    </div>
  );
}
