
const fastify = require("fastify")({ logger: true });
const { Server } = require("socket.io");
const pool = require("./db");
const { createClient } = require("redis");
const { createAdapter } = require("@socket.io/redis-adapter");
const pubClient = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  socket: {
    reconnectStrategy: (retries) => {
  return Math.min((retries + 1) * 1000, 5000);
},
  },
});
const subClient = pubClient.duplicate();
pubClient.on("error", (error) => {
  console.error("Redis Publisher Error:", error.message);
});

subClient.on("error", (error) => {
  console.error("Redis Subscriber Error:", error.message);
});
pubClient.on("ready", () => {
  console.log("Redis Publisher is ready!");
});

subClient.on("ready", () => {
  console.log("Redis Subscriber is ready!");
});
fastify.get("/", async (request, reply) => {
  return { message: "Collaborative Canvas Server is running!" };
});

fastify.get("/health", async (request, reply) => {
  const health = {
    status: "ok",
    postgres: "connected",
    redis: "connected",
  };

  try {
    await pool.query("SELECT 1");
  } catch (error) {
    health.status = "unhealthy";
    health.postgres = "disconnected";
  }

  if (!pubClient.isReady || !subClient.isReady) {
    health.status = "unhealthy";
    health.redis = "disconnected";
  }

  if (health.status === "unhealthy") {
    return reply.code(503).send(health);
  }

  return reply.code(200).send(health);
});

const start = async () => {
  try {
        await pool.query("SELECT 1");
    console.log("PostgreSQL connected successfully!");
await Promise.all([
  pubClient.connect(),
  subClient.connect(),
]);

if (!pubClient.isReady || !subClient.isReady) {
  throw new Error("Redis clients are not ready!");
}

console.log("Redis connected successfully!");
    const PORT = Number(process.env.PORT) || 3001;

await fastify.listen({ port: PORT, host: "0.0.0.0" });


    const io = new Server(fastify.server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:5173",
        methods: ["GET", "POST"],
      },
    });
    io.adapter(createAdapter(pubClient, subClient));

console.log("Redis adapter attached successfully!");

   io.on("connection", (socket) => {
  console.log("User connected:", socket.id);
  socket.on("joinRoom", async (roomId) => {

  if (
    typeof roomId !== "string" ||
    roomId.trim().length === 0 ||
    roomId.length > 100
  ) {
    console.warn("Room join rejected: Invalid room ID");
    return;
  }

  try {
    socket.join(roomId);
    socket.data.roomId = roomId;

    console.log(`User ${socket.id} joined room: ${roomId}`);

    const result = await pool.query(
      `SELECT
        id,
        type,
        points,
        color,
        width,
        is_deleted AS "isDeleted"
       FROM drawing_actions
       WHERE room_id = $1
       ORDER BY created_at ASC, id ASC`,
      [roomId]
    );

    socket.emit("loadHistory", result.rows);

const redoResult = await pool.query(
  `SELECT
    id,
    type,
    points,
    color,
    width,
    is_deleted AS "isDeleted"
   FROM drawing_actions
   WHERE room_id = $1
     AND is_deleted = TRUE
     AND undone_at IS NOT NULL
   ORDER BY undone_at ASC`,
  [roomId]
);

socket.emit("loadRedoStack", redoResult.rows);

console.log("Redo history loaded:", redoResult.rows.length);


    console.log("Previous drawings loaded:", result.rows.length);
  } catch (error) {
    console.error("Error loading room history:", error.message);
  }
});
  // Send a new drawing stroke to every other connected user

socket.on("draw", async (stroke) => {
  if (!socket.data.roomId) {
    console.warn("Drawing rejected: User has not joined a room");
    return;
  }

  if (
    !stroke ||
    !stroke.id ||
    !Array.isArray(stroke.points) ||
    !stroke.color ||
    typeof stroke.width !== "number"
  ) {
    console.warn("Drawing rejected: Invalid drawing data");
    return;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `UPDATE drawing_actions
       SET undone_at = NULL
       WHERE room_id = $1
         AND is_deleted = TRUE
         AND undone_at IS NOT NULL`,
      [socket.data.roomId]
    );

    await client.query(
      `INSERT INTO drawing_actions
       (id, room_id, type, points, color, width, is_deleted)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        stroke.id,
        socket.data.roomId,
        stroke.type,
        JSON.stringify(stroke.points),
        stroke.color,
        stroke.width,
        false,
      ]
    );

    await client.query("COMMIT");

    io.to(socket.data.roomId).emit("clearRedoStack");

    socket.to(socket.data.roomId).emit("draw", stroke);

    console.log("Drawing saved to database:", stroke.id);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error saving drawing:", error.message);
  } finally {
    client.release();
  }
});


socket.on("undo", async (action) => {

  if (!socket.data.roomId || !action || !action.id) {
    console.warn("Undo rejected: Invalid action or room");
    return;
  }

  try {
    await pool.query(
      `UPDATE drawing_actions
       SET is_deleted = TRUE,
           undone_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND room_id = $2`,
      [action.id, socket.data.roomId]
    );

    socket.to(socket.data.roomId).emit("undo", action);

    console.log("Undo saved to database:", action.id);
  } catch (error) {
    console.error("Error saving undo:", error.message);
  }
});


socket.on("redo", async (actionId) => {

  if (
    !socket.data.roomId ||
    typeof actionId !== "string" ||
    actionId.trim().length === 0
  ) {
    console.warn("Redo rejected: Invalid action ID or room");
    return;
  }

  try {
    await pool.query(
      `UPDATE drawing_actions
       SET is_deleted = FALSE,
           undone_at = NULL
       WHERE id = $1 AND room_id = $2`,
      [actionId, socket.data.roomId]
    );

    socket.to(socket.data.roomId).emit("redo", actionId);

    console.log("Redo saved to database:", actionId);
  } catch (error) {
    console.error("Error saving redo:", error.message);
  }
});


socket.on("clear", async () => {

  if (!socket.data.roomId) {
    console.warn("Clear rejected: User has not joined a room");
    return;
  }

  try {
    await pool.query(
      `UPDATE drawing_actions
       SET is_deleted = TRUE,
           undone_at = NULL
       WHERE room_id = $1`,
      [socket.data.roomId]
    );

    socket.to(socket.data.roomId).emit("clear");

    console.log("Canvas cleared in database for room:", socket.data.roomId);
  } catch (error) {
    console.error("Error saving clear:", error.message);
  }
});


  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});
    console.log("Socket.IO is ready!");

    // Graceful Server Shutdown
    const shutdown = async (signal) => {
      fastify.log.info(`${signal} received. Starting graceful shutdown...`);

      try {
        // Disconnect all connected users
        io.disconnectSockets(true);

        // Close Fastify server
        await fastify.close();

        // Close Redis connections
        if (pubClient.isOpen) {
          await pubClient.quit();
        }

        if (subClient.isOpen) {
          await subClient.quit();
        }

        // Close PostgreSQL connection pool
        await pool.end();

        fastify.log.info("Graceful shutdown completed successfully!");
      } catch (error) {
        fastify.log.error(error);
        process.exitCode = 1;
      }
    };

    // Handle terminal stop and system shutdown signals
    process.once("SIGINT", () => shutdown("SIGINT"));
    process.once("SIGTERM", () => shutdown("SIGTERM"));

  } catch (error) {
    fastify.log.error(error);
    process.exit(1);
  }
};

start();
