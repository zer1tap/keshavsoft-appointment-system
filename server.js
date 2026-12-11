import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import {
  getAllAppointments,
  createAppointment,
  updateAppointmentStatus,
  deleteAppointment,
  getCurrentCalledAppointment
} from "./src/appointmentStore.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Expose KeshavSoft's @keshavsoft/json-to-tag package to browser ES modules
app.use(
  "/vendor/json-to-tag",
  express.static(path.join(__dirname, "node_modules/@keshavsoft/json-to-tag"))
);

// Broadcast helper to all connected WebSocket clients (supports multiple display screens)
function broadcastEvent(type, payload) {
  const message = JSON.stringify({
    type,
    payload,
    timestamp: new Date().toISOString()
  });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(message);
    }
  }
}

wss.on("connection", (ws) => {
  // Immediately sync current state on connect (recovery after refresh)
  ws.send(
    JSON.stringify({
      type: "INIT_STATE",
      payload: {
        current: getCurrentCalledAppointment(),
        appointments: getAllAppointments()
      }
    })
  );
});

// -------------------- REST API Routes --------------------

// Get all appointments
app.get("/api/appointments", (req, res) => {
  res.json({
    success: true,
    data: getAllAppointments()
  });
});

// Get currently called appointment (used for display recovery)
app.get("/api/appointments/current", (req, res) => {
  res.json({
    success: true,
    data: getCurrentCalledAppointment()
  });
});

// Register a new patient appointment
app.post("/api/appointments", (req, res) => {
  const { patientName, mobileNumber } = req.body || {};

  if (!patientName || !patientName.trim()) {
    return res.status(400).json({ success: false, error: "Patient name is required." });
  }
  if (!mobileNumber || !/^\d{10}$/.test(mobileNumber.trim())) {
    return res
      .status(400)
      .json({ success: false, error: "A valid 10-digit mobile number is required." });
  }

  const created = createAppointment({ patientName, mobileNumber });
  broadcastEvent("APPOINTMENT_CREATED", {
    appointment: created,
    appointments: getAllAppointments(),
    current: getCurrentCalledAppointment()
  });

  res.status(201).json({ success: true, data: created });
});

// Update appointment status (Waiting / Called / Completed)
app.patch("/api/appointments/:id/status", (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};

  try {
    const updated = updateAppointmentStatus(id, status);
    if (!updated) {
      return res.status(404).json({ success: false, error: "Appointment not found." });
    }

    const eventType = status === "Called" ? "APPOINTMENT_CALLED" : "APPOINTMENT_UPDATED";
    broadcastEvent(eventType, {
      appointment: updated,
      appointments: getAllAppointments(),
      current: getCurrentCalledAppointment()
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Delete an appointment
app.delete("/api/appointments/:id", (req, res) => {
  const deleted = deleteAppointment(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, error: "Appointment not found." });
  }

  broadcastEvent("APPOINTMENT_DELETED", {
    appointments: getAllAppointments(),
    current: getCurrentCalledAppointment()
  });

  res.json({ success: true });
});

server.listen(PORT, () => {
  console.log(`\n=======================================================`);
  console.log(`  KeshavSoft Appointment Notification System Running`);
  console.log(`  Home / Launcher : http://localhost:${PORT}`);
  console.log(`  Doctor Portal   : http://localhost:${PORT}/doctor.html`);
  console.log(`  Display Screen  : http://localhost:${PORT}/display.html`);
  console.log(`=======================================================\n`);
});
