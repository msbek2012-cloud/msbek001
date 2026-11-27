const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const os = require('os');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

app.use(express.static(__dirname));

// ===== Xonalar =====
const rooms = new Map();

function genCode() {
  let code;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); }
  while (rooms.has(code));
  return code;
}

// ===== Socket ulanishlari =====
io.on('connection', (socket) => {
  let roomCode = null;

  // Xona yaratish
  socket.on('create-room', ({ name, team }, cb) => {
    const code = genCode();
    rooms.set(code, { players: new Map() });
    doJoin(code, name, team);
    cb({ ok: true, code, id: socket.id });
  });

  // Xonaga qo'shilish
  socket.on('join-room', ({ code, name, team }, cb) => {
    if (!rooms.has(code)) return cb({ ok: false, err: 'Xona topilmadi!' });
    doJoin(code, name, team);
    const pObj = {};
    rooms.get(code).players.forEach((p, id) => { if (id !== socket.id) pObj[id] = p; });
    cb({ ok: true, code, id: socket.id, players: pObj });
  });

  function doJoin(code, name, team) {
    roomCode = code;
    socket.join(code);
    const p = { name, team, x: 0, z: 0, yaw: 0, pitch: 0, w: 0, hp: 100, alive: true, kills: 0, deaths: 0 };
    rooms.get(code).players.set(socket.id, p);
    socket.to(code).emit('player-joined', { id: socket.id, ...p });
    console.log(`  [${code}] ${name} qo'shildi (${team === 0 ? 'Ko\'k' : 'Qizil'}). Jami: ${rooms.get(code).players.size}`);
  }

  // Harakat
  socket.on('move', (d) => {
    if (!roomCode || !rooms.has(roomCode)) return;
    const p = rooms.get(roomCode).players.get(socket.id);
    if (p) { p.x = d.x; p.z = d.z; p.yaw = d.yaw; p.pitch = d.pitch; p.w = d.w; }
    socket.to(roomCode).volatile.emit('moved', { id: socket.id, x: d.x, z: d.z, yaw: d.yaw, pitch: d.pitch, w: d.w });
  });

  // O'q effekti
  socket.on('shoot', (d) => {
    if (roomCode) socket.to(roomCode).emit('shot', { id: socket.id, f: d.f, t: d.t });
  });

  // Zarba
  socket.on('hit', ({ tid, dmg }) => {
    if (!roomCode || !rooms.has(roomCode)) return;
    const room = rooms.get(roomCode);
    const target = room.players.get(tid);
    const attacker = room.players.get(socket.id);
    if (!target || !target.alive || !attacker) return;

    target.hp = Math.max(0, target.hp - dmg);

    if (target.hp <= 0) {
      target.alive = false;
      target.deaths++;
      attacker.kills++;
      io.to(roomCode).emit('killed', {
        kid: socket.id, kn: attacker.name,
        tid, tn: target.name,
        kk: attacker.kills, td: target.deaths
      });
      // 3 soniyadan keyin qayta tug'ilish
      setTimeout(() => {
        if (rooms.has(roomCode) && room.players.has(tid)) {
          target.hp = 100;
          target.alive = true;
          io.to(roomCode).emit('respawned', { id: tid });
        }
      }, 3000);
    } else {
      io.to(roomCode).emit('hp', { id: tid, hp: target.hp });
    }
  });

  // Uzilish
  socket.on('disconnect', () => {
    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode);
      const p = room.players.get(socket.id);
      if (p) console.log(`  [${roomCode}] ${p.name} chiqdi.`);
      room.players.delete(socket.id);
      socket.to(roomCode).emit('player-left', { id: socket.id });
      if (room.players.size === 0) { rooms.delete(roomCode); console.log(`  [${roomCode}] Xona o'chirildi.`); }
    }
  });
});

// ===== Server ishga tushirish =====
function getIP() {
  for (const nets of Object.values(os.networkInterfaces()))
    for (const n of nets) if (n.family === 'IPv4' && !n.internal) return n.address;
  return 'localhost';
}

const PORT = 3000;
httpServer.listen(PORT, '0.0.0.0', () => {
  const ip = getIP();
  console.log('');
  console.log('  ╔═══════════════════════════════════════════╗');
  console.log('  ║   🎮  CS 1.6 Online Server ishga tushdi!  ║');
  console.log('  ╠═══════════════════════════════════════════╣');
  console.log(`  ║  📍 Siz:      http://localhost:${PORT}/oyin-online.html`);
  console.log(`  ║  📡 Do'stlar: http://${ip}:${PORT}/oyin-online.html`);
  console.log('  ╚═══════════════════════════════════════════╝');
  console.log('');
});

