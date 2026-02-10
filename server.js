import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import sqlite3 from "sqlite3";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

const dbPath = path.join(__dirname, "data", "bookings.sqlite");
const db = new sqlite3.Database(dbPath);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const OPEN_TIME = "10:00";
const CLOSE_TIME = "21:30";
const SLOT_MINUTES = 35;

const initializeDb = () => {
  db.serialize(() => {
    db.run(
      `CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        bookingNumber TEXT NOT NULL,
        createdAt TEXT NOT NULL
      )`
    );
  });
};

const parseTimeToMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

const formatBookingNumber = (dateStr, timeStr) => {
  const date = new Date(`${dateStr}T${timeStr}:00`);
  const day = String(date.getDate()).padStart(2, "0");
  return `${day}/${timeStr}`;
};

const isTuesday = (dateStr) => {
  const date = new Date(`${dateStr}T00:00:00`);
  return date.getDay() === 2;
};

const isValidSlot = (timeStr) => {
  const openMinutes = parseTimeToMinutes(OPEN_TIME);
  const closeMinutes = parseTimeToMinutes(CLOSE_TIME);
  const timeMinutes = parseTimeToMinutes(timeStr);
  const endMinutes = timeMinutes + SLOT_MINUTES;

  if (timeMinutes < openMinutes || endMinutes > closeMinutes) {
    return false;
  }

  return (timeMinutes - openMinutes) % SLOT_MINUTES === 0;
};

const checkSlotAvailable = (dateStr, timeStr) =>
  new Promise((resolve, reject) => {
    db.get(
      "SELECT id FROM bookings WHERE date = ? AND time = ?",
      [dateStr, timeStr],
      (err, row) => {
        if (err) return reject(err);
        resolve(!row);
      }
    );
  });

const insertBooking = (booking) =>
  new Promise((resolve, reject) => {
    const { name, phone, date, time, bookingNumber } = booking;
    const createdAt = new Date().toISOString();
    db.run(
      "INSERT INTO bookings (name, phone, date, time, bookingNumber, createdAt) VALUES (?, ?, ?, ?, ?, ?)",
      [name, phone, date, time, bookingNumber, createdAt],
      function (err) {
        if (err) return reject(err);
        resolve({ id: this.lastID, createdAt });
      }
    );
  });

app.post("/api/bookings", async (req, res) => {
  try {
    const { name, phone, date, time } = req.body || {};

    if (!name || !phone || !date || !time) {
      return res.status(400).json({ message: "Faltan campos obligatorios." });
    }

    if (isTuesday(date)) {
      return res.status(400).json({ message: "Los martes no se aceptan reservas." });
    }

    if (!isValidSlot(time)) {
      return res
        .status(400)
        .json({ message: "Horario inválido. Debe ser en bloques de 35 minutos entre 10:00 y 21:30." });
    }

    const available = await checkSlotAvailable(date, time);
    if (!available) {
      return res.status(409).json({ message: "Ese horario ya está reservado." });
    }

    const bookingNumber = formatBookingNumber(date, time);
    const result = await insertBooking({ name, phone, date, time, bookingNumber });

    return res.status(201).json({
      message: "Reserva confirmada.",
      bookingNumber,
      bookingId: result.id
    });
  } catch (error) {
    return res.status(500).json({ message: "Error del servidor." });
  }
});

app.get("/api/bookings.csv", (_req, res) => {
  db.all("SELECT * FROM bookings ORDER BY date, time", (err, rows) => {
    if (err) {
      return res.status(500).send("Error al generar CSV.");
    }

    const header = "id,name,phone,date,time,bookingNumber,createdAt";
    const lines = rows.map(
      (row) =>
        `${row.id},"${row.name}","${row.phone}",${row.date},${row.time},${row.bookingNumber},${row.createdAt}`
    );

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=reservas.csv");
    res.send([header, ...lines].join("\n"));
  });
});

initializeDb();

app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});
