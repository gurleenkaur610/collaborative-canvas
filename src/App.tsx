import { useState, useRef } from "react";
import './App.css';

type Point = {
  x: number;
  y: number;
};

type DrawAction = {
  id: string;
  type: 'freehand';
  points: Point[];
  color: string;
  width: number;
  isDeleted: boolean;
};

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState('#2563eb');
  const [brushSize, setBrushSize] = useState(4);
  const [isDrawing, setIsDrawing] = useState(false);
  const [history, setHistory] = useState<DrawAction[]>([]);
  const currentAction = useRef<DrawAction | null>(null);

  function redraw(actions: DrawAction[]) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    actions.forEach((action) => {
      if (action.isDeleted || action.points.length === 0) return;

      ctx.beginPath();
      ctx.strokeStyle = action.color;
      ctx.lineWidth = action.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.moveTo(action.points[0].x, action.points[0].y);

      action.points.slice(1).forEach((point) => {
        ctx.lineTo(point.x, point.y);
      });

      if (action.points.length === 1) {
        ctx.lineTo(action.points[0].x + 0.1, action.points[0].y);
      }

      ctx.stroke();
    });
  }

  function getPoint(event: React.MouseEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) * (event.currentTarget.width / rect.width),
      y: (event.clientY - rect.top) * (event.currentTarget.height / rect.height),
    };
  }

  function startDrawing(event: React.MouseEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;

    const point = getPoint(event);

    currentAction.current = {
      id: crypto.randomUUID(),
      type: 'freehand',
      points: [point],
      color,
      width: brushSize,
      isDeleted: false,
    };

    setIsDrawing(true);

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.moveTo(point.x, point.y);
  }

  function draw(event: React.MouseEvent<HTMLCanvasElement>) {
    if (!isDrawing || !currentAction.current) return;

    const point = getPoint(event);
    currentAction.current.points.push(point);

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }

  function stopDrawing() {
    const action = currentAction.current;

    if (!isDrawing || !action) return;

    currentAction.current = null;
    setIsDrawing(false);

    setHistory((previous) => {
      const updated = [...previous, action];
      redraw(updated);
      return updated;
    });
  }

  function undo() {
    setHistory((previous) => {
      const updated = [...previous];
      const lastAction = [...updated].reverse().find(
        (action) => !action.isDeleted
      );

      if (lastAction) {
        lastAction.isDeleted = true;
      }

      redraw(updated);
      return updated;
    });
  }

  function clearCanvas() {
    setHistory((previous) => {
      const updated = previous.map((action) => ({
        ...action,
        isDeleted: true,
      }));

      redraw(updated);
      return updated;
    });
  }

  return (
    <main className="app">
      <header className="topbar">
        <h1>Canvas<span>Collab</span></h1>
        <p>Real-Time Collaborative Drawing</p>
      </header>

      <section className="workspace">
        <div className="toolbar">
          <label htmlFor="color">Color</label>
          <input
            id="color"
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />

          <label htmlFor="brushSize">Brush: {brushSize}px</label>
          <input
            id="brushSize"
            type="range"
            min="1"
            max="20"
            value={brushSize}
            onChange={(event) => setBrushSize(Number(event.target.value))}
          />

          <button onClick={undo}>Undo</button>
          <button onClick={clearCanvas}>Clear all</button>
        </div>

        <canvas
          ref={canvasRef}
          width={900}
          height={500}
          className="drawing-canvas"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
        />

        <p className="hint">
          Draw, change brush size, undo your last stroke, or clear the canvas.
        </p>
        <p className="hint">Recorded strokes: {history.length}</p>
      </section>
    </main>
  );
}

export default App;
