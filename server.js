const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
  transports: ["websocket", "polling"]
});

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS || 50);
const ROOM = "shahr-azad-city";
const players = new Map();

app.get("/", (_req, res) => {
  res.type("text").send("Shahr Azad multiplayer server is running.");
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    players: players.size,
    maxPlayers: MAX_PLAYERS,
    room: ROOM
  });
});

io.on("connection", (socket) => {
  if (players.size >= MAX_PLAYERS) {
    socket.emit("server-full", { message: "ظرفیت سرور تکمیل است." });
    socket.disconnect(true);
    return;
  }

  const player = {
    id: socket.id,
    x: 0,
    y: 0,
    z: 0,
    rotation: 0,
    inVehicle: false
  };

  players.set(socket.id, player);
  socket.join(ROOM);

  socket.emit("world-state", Array.from(players.values()));
  socket.to(ROOM).emit("player-joined", player);
  io.to(ROOM).emit("player-count", players.size);

  socket.on("player-update", (data) => {
    if (!data || typeof data !== "object") return;

    const current = players.get(socket.id);
    if (!current) return;

    // Accept only basic numeric movement values from clients.
    const next = { ...current };
    for (const key of ["x", "y", "z", "rotation"]) {
      if (Number.isFinite(data[key])) next[key] = Math.max(-100000, Math.min(100000, data[key]));
    }
    if (typeof data.inVehicle === "boolean") next.inVehicle = data.inVehicle;

    players.set(socket.id, next);
    socket.to(ROOM).emit("player-updated", next);
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);
    socket.to(ROOM).emit("player-left", { id: socket.id });
    io.to(ROOM).emit("player-count", players.size);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Shahr Azad server listening on ${PORT}; capacity=${MAX_PLAYERS}`);
});
