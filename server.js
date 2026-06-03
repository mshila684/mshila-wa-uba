const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const JWT_SECRET = process.env.JWT_SECRET || "mshila-secret-2024";

// ─────────────────────────────────────────────
// IN-MEMORY DATA (replace with MongoDB in prod)
// ─────────────────────────────────────────────

const OWNER = {
  id: "owner-001",
  name: "Joseph Mshila",
  role: "Manager",
  email: "josephondo68@gmail.com",
  phone: "0701927320",
  password: bcrypt.hashSync("MshilaAdmin2024!", 10),
};

const DRIVERS = [
  { id: "d1", name: "John Otieno",   age: 34, email: "john@mshila.co.ke",   nationalId: "23456781", plate: "KDA 123A", route: "Mombasa – Malindi",        status: "active" },
  { id: "d2", name: "James Kamau",   age: 29, email: "james@mshila.co.ke",  nationalId: "34567892", plate: "KDB 456B", route: "Malindi – Watamu",          status: "active" },
  { id: "d3", name: "Peter Omondi",  age: 41, email: "peter@mshila.co.ke",  nationalId: "45678903", plate: "KDC 789C", route: "Mombasa – Kilifi",          status: "active" },
  { id: "d4", name: "Andrew Mwangi", age: 36, email: "andrew@mshila.co.ke", nationalId: "56789014", plate: "KDD 012D", route: "Kilifi – Malindi",          status: "active" },
  { id: "d5", name: "Jane Akinyi",   age: 27, email: "jane@mshila.co.ke",   nationalId: "67890125", plate: "KDE 345E", route: "Mombasa – Diani",           status: "active" },
  { id: "d6", name: "June Wanjiku",  age: 31, email: "june@mshila.co.ke",   nationalId: "78901236", plate: "KDF 678F", route: "Diani – Ukunda",            status: "active" },
  { id: "d7", name: "Micah Njoroge", age: 38, email: "micah@mshila.co.ke",  nationalId: "89012347", plate: "KDG 901G", route: "Mombasa – Kwale",           status: "active" },
  { id: "d8", name: "Isaiah Mutua",  age: 33, email: "isaiah@mshila.co.ke", nationalId: "90123458", plate: "KDH 234H", route: "Mombasa – Shimba Hills",   status: "active" },
];

const ROUTES = [
  { id: "r1", from: "Mombasa", to: "Malindi",       price: 650,  duration: "2h 30m", distance: "120km" },
  { id: "r2", from: "Mombasa", to: "Watamu",        price: 700,  duration: "2h 45m", distance: "130km" },
  { id: "r3", from: "Mombasa", to: "Kilifi",        price: 350,  duration: "1h 15m", distance: "60km"  },
  { id: "r4", from: "Mombasa", to: "Diani",         price: 300,  duration: "1h",     distance: "35km"  },
  { id: "r5", from: "Mombasa", to: "Kwale",         price: 280,  duration: "1h",     distance: "32km"  },
  { id: "r6", from: "Mombasa", to: "Lamu",          price: 1200, duration: "5h",     distance: "220km" },
  { id: "r7", from: "Mombasa", to: "Shimba Hills",  price: 320,  duration: "1h 20m", distance: "40km"  },
  { id: "r8", from: "Malindi", to: "Watamu",        price: 150,  duration: "30m",    distance: "20km"  },
  { id: "r9", from: "Kilifi",  to: "Malindi",       price: 350,  duration: "1h 15m", distance: "60km"  },
  { id:"r10", from: "Diani",   to: "Ukunda",        price: 80,   duration: "15m",    distance: "8km"   },
  { id:"r11", from: "Mombasa", to: "Voi",           price: 500,  duration: "2h",     distance: "150km" },
  { id:"r12", from: "Mombasa", to: "Msambweni",     price: 260,  duration: "55m",    distance: "50km"  },
];

let bookings = [];
let feedbacks = [];
let chatMessages = [];

// ─────────────────────────────────────────────
// AUTH MIDDLEWARE
// ─────────────────────────────────────────────
function authOwner(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== "owner") return res.status(403).json({ error: "Forbidden" });
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

// ─────────────────────────────────────────────
// AUTH ROUTES
// ─────────────────────────────────────────────
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  if (email !== OWNER.email) return res.status(401).json({ error: "Invalid credentials" });
  if (!bcrypt.compareSync(password, OWNER.password)) return res.status(401).json({ error: "Invalid credentials" });
  const token = jwt.sign({ id: OWNER.id, role: "owner", name: OWNER.name }, JWT_SECRET, { expiresIn: "8h" });
  res.json({ token, name: OWNER.name, role: "owner" });
});

// ─────────────────────────────────────────────
// PUBLIC ROUTES
// ─────────────────────────────────────────────
app.get("/api/routes", (req, res) => res.json(ROUTES));

app.post("/api/book", (req, res) => {
  const { name, phone, email, route, seats, date, paymentMethod } = req.body;
  if (!name || !phone || !route || !seats || !date) return res.status(400).json({ error: "Missing required fields" });
  const routeData = ROUTES.find(r => r.id === route);
  if (!routeData) return res.status(404).json({ error: "Route not found" });
  const booking = {
    id: "BK" + Date.now(),
    name, phone, email,
    route: routeData,
    seats: parseInt(seats),
    date,
    paymentMethod,
    totalCost: routeData.price * parseInt(seats),
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);
  io.emit("new_booking", booking);
  res.json({ success: true, booking });
});

app.post("/api/feedback", (req, res) => {
  const { name, message, type } = req.body;
  if (!name || !message) return res.status(400).json({ error: "Name and message required" });
  const fb = { id: "FB" + Date.now(), name, message, type: type || "customer", createdAt: new Date().toISOString(), replies: [] };
  feedbacks.push(fb);
  io.emit("new_feedback", fb);
  res.json({ success: true, feedback: fb });
});

app.get("/api/feedback", (req, res) => res.json(feedbacks));

// ─────────────────────────────────────────────
// OWNER-ONLY ROUTES
// ─────────────────────────────────────────────
app.get("/api/admin/drivers", authOwner, (req, res) => res.json(DRIVERS));
app.get("/api/admin/bookings", authOwner, (req, res) => res.json(bookings));

app.post("/api/admin/feedback/reply", authOwner, (req, res) => {
  const { feedbackId, reply } = req.body;
  const fb = feedbacks.find(f => f.id === feedbackId);
  if (!fb) return res.status(404).json({ error: "Feedback not found" });
  fb.replies.push({ from: "Driver/Admin", message: reply, createdAt: new Date().toISOString() });
  io.emit("feedback_reply", { feedbackId, reply: fb.replies[fb.replies.length - 1] });
  res.json({ success: true });
});

// ─────────────────────────────────────────────
// SOCKET.IO CHAT
// ─────────────────────────────────────────────
io.on("connection", (socket) => {
  socket.emit("chat_history", chatMessages.slice(-50));
  socket.on("chat_message", (msg) => {
    const message = { id: Date.now(), ...msg, time: new Date().toLocaleTimeString() };
    chatMessages.push(message);
    if (chatMessages.length > 200) chatMessages.shift();
    io.emit("chat_message", message);
  });
});

// Health check
app.get("/health", (req, res) => res.json({ status: "ok", service: "Mshila Uber Transport Services" }));

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`🚐 Mshila Server running on http://localhost:${PORT}`));
