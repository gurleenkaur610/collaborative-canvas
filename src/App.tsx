
import { useRef, useState, useEffect } from 'react';
import { io } from 'socket.io-client';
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
  sentAt?: number;
};

const serverPort =
  new URLSearchParams(window.location.search).get('server') || '3001';

const serverUrl =
  import.meta.env.VITE_SERVER_URL || `http://localhost:${serverPort}`;

const socket = io(serverUrl, {
  autoConnect: false,
});

const roomId =
  new URLSearchParams(window.location.search).get('room');

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [color, setColor] = useState('#2563eb');
  const [brushSize, setBrushSize] = useState(4);
  const [isDrawing, setIsDrawing] = useState(false);
  const [history, setHistory] = useState<DrawAction[]>([]);
  const [redoStack, setRedoStack] = useState<DrawAction[]>([]);
  const currentAction = useRef<DrawAction | null>(null);

  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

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

  // Open a room while preserving other URL parameters.
  function openRoom(id: string) {
    const params = new URLSearchParams(window.location.search);

    params.set('room', id);

    window.location.href =
      `${window.location.pathname}?${params.toString()}`;
  }

  // Return to the welcome screen.
  function goHome() {
    const params = new URLSearchParams(window.location.search);

    params.delete('room');

    const query = params.toString();

    window.location.href =
      `${window.location.pathname}${query ? `?${query}` : ''}`;
  }

  // Create a new room.
  function createNewRoom() {
    const newRoomId = crypto.randomUUID();

    openRoom(newRoomId);
  }

  // Join an existing room.
  function joinExistingRoom() {
    const id = joinRoomInput.trim();

    if (!id) {
      alert('Please enter a Room ID');
      return;
    }

    openRoom(id);
  }

  // Copy the room link.
  async function shareRoom() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus('Room link copied!');
    } catch {
      setCopyStatus('Could not copy. Please copy the URL manually.');
    }
  }

  // Connect to the server only when a room is selected.
  useEffect(() => {
    if (!roomId) return;

    socket.on('connect', () => {
      console.log('Connected to server:', socket.id);

      socket.emit('joinRoom', roomId);
      console.log('Requested to join room:', roomId);
    });

    socket.on('connect_error', (error) => {
      console.log('Connection failed:', error.message);
    });

    socket.on('draw', (action: DrawAction) => {
      if (action.sentAt) {
        const latency = Date.now() - action.sentAt;
        console.log('Drawing latency:', latency, 'ms');
      }

      setHistory((previous) => {
        const updated = [...previous, action];
        redraw(updated);
        return updated;
      });
    });

    // Undo listener
    socket.on('undo', (action: DrawAction) => {
      setRedoStack((previous) => [...previous, action]);

      setHistory((previous) => {
        const updated = previous.map((item) =>
          item.id === action.id
            ? { ...item, isDeleted: true }
            : item
        );

        redraw(updated);
        return updated;
      });
    });

    // Redo listener
    socket.on('redo', (actionId: string) => {
      setRedoStack((previous) =>
        previous.filter((action) => action.id !== actionId)
      );

      setHistory((previous) => {
        const updated = previous.map((action) =>
          action.id === actionId
            ? { ...action, isDeleted: false }
            : action
        );

        redraw(updated);
        return updated;
      });
    });

    socket.on('clearRedoStack', () => {
      setRedoStack([]);
    });

    // Clear listener
    socket.on('clear', () => {
      setHistory((previous) => {
        const updated = previous.map((action) => ({
          ...action,
          isDeleted: true,
        }));

        redraw(updated);
        return updated;
      });
    });

    // Load saved drawings from PostgreSQL
    socket.on('loadHistory', (actions: DrawAction[]) => {
      setHistory(actions);
      setRedoStack([]);
      redraw(actions);

      console.log('Previous drawings loaded:', actions.length);
    });

    socket.on('loadRedoStack', (actions: DrawAction[]) => {
      setRedoStack(actions);
      console.log('Redo history restored:', actions.length);
    });

    socket.connect();

    return () => {
      socket.off('connect');
      socket.off('connect_error');
      socket.off('draw');
      socket.off('undo');
      socket.off('redo');
      socket.off('clear');
      socket.off('clearRedoStack');
      socket.off('loadHistory');
      socket.off('loadRedoStack');

      socket.disconnect();
    };
  }, []);

  function getPoint(
    event: React.MouseEvent<HTMLCanvasElement>
  ): Point {
    const rect = event.currentTarget.getBoundingClientRect();

    return {
      x:
        (event.clientX - rect.left) *
        (event.currentTarget.width / rect.width),
      y:
        (event.clientY - rect.top) *
        (event.currentTarget.height / rect.height),
    };
  }

  // Start drawing
  function startDrawing(
    event: React.MouseEvent<HTMLCanvasElement>
  ) {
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

  // Continue drawing
  function draw(event: React.MouseEvent<HTMLCanvasElement>) {
    if (!isDrawing || !currentAction.current) return;

    const point = getPoint(event);
    currentAction.current.points.push(point);

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }

  // Stop drawing and send the stroke to the server.
  function stopDrawing() {
    const action = currentAction.current;

    if (!isDrawing || !action) return;

    currentAction.current = null;
    setIsDrawing(false);
    setRedoStack([]);

    setHistory((previous) => {
      const updated = [...previous, action];
      redraw(updated);
      return updated;
    });

    action.sentAt = Date.now();

    socket.emit('draw', action);
  }

  // Undo
  function undo() {
    const lastAction = [...history]
      .reverse()
      .find((action) => !action.isDeleted);

    if (!lastAction) return;

    socket.emit('undo', lastAction);

    setRedoStack((previous) => [...previous, lastAction]);

    setHistory((previous) => {
      const updated = previous.map((action) =>
        action.id === lastAction.id
          ? { ...action, isDeleted: true }
          : action
      );

      redraw(updated);
      return updated;
    });
  }

  // Redo
  function redo() {
    const lastUndoneAction = redoStack[redoStack.length - 1];

    if (!lastUndoneAction) return;

    socket.emit('redo', lastUndoneAction.id);

    setRedoStack((previous) => previous.slice(0, -1));

    setHistory((previous) => {
      const updated = previous.map((action) =>
        action.id === lastUndoneAction.id
          ? { ...action, isDeleted: false }
          : action
      );

      redraw(updated);
      return updated;
    });
  }

  // Clear canvas
  function clearCanvas() {
    setRedoStack([]);

    setHistory((previous) => {
      const updated = previous.map((action) => ({
        ...action,
        isDeleted: true,
      }));

      redraw(updated);
      return updated;
    });

    socket.emit('clear');
  }

  // Show welcome screen when no room is selected.
  if (!roomId) {
    return (
      <main className="app">
        <header className="topbar">
          <h1>
            Canvas<span>Collab</span>
          </h1>
          <p>Real-Time Collaborative Drawing</p>
        </header>

        <section className="room-home">
          <h2>Collaborative Canvas</h2>
          <p>Draw together, in real time.</p>

          <div className="room-card">
            <h3>Create a New Room</h3>
            <p>
              Create your own drawing room and invite others.
            </p>

            <button onClick={createNewRoom}>
              Create New Room
            </button>
          </div>

          <div className="room-card">
            <h3>Join an Existing Room</h3>
            <p>Enter the Room ID shared with you.</p>

            <input
              type="text"
              placeholder="Enter Room ID"
              value={joinRoomInput}
              onChange={(event) =>
                setJoinRoomInput(event.target.value)
              }
            />

            <button onClick={joinExistingRoom}>
              Join Room
            </button>
          </div>
        </section>
      </main>
    );
  }

  // Drawing room screen
  return (
    <main className="app">
      <header className="topbar">
        <h1>
          Canvas<span>Collab</span>
        </h1>
        <p>Real-Time Collaborative Drawing</p>
      </header>

      <section className="workspace">
        <div className="toolbar">
          <button onClick={goHome}>
            ← Back to Home
          </button>

          <label htmlFor="color">Color</label>

          <input
            id="color"
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />

          <label htmlFor="brushSize">
            Brush: {brushSize}px
          </label>

          <input
            id="brushSize"
            type="range"
            min="1"
            max="20"
            value={brushSize}
            onChange={(event) =>
              setBrushSize(Number(event.target.value))
            }
          />

          <button onClick={undo}>Undo</button>
          <button onClick={redo}>Redo</button>
          <button onClick={clearCanvas}>Clear all</button>

          <button onClick={shareRoom}>Share Room</button>

          <span>Room ID: {roomId}</span>

          {copyStatus && <span>{copyStatus}</span>}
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

        <p className="hint">
          Recorded strokes: {history.length}
        </p>
      </section>
    </main>
  );
}

export default App;
