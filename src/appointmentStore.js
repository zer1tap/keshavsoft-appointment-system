import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { kschema } from "@keshavsoft/kschema";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "../data");
const DATA_FILE = path.join(DATA_DIR, "appointments.json");

// Ensure data directory and JSON file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, "[]", "utf-8");
}

// Configure KeshavSoft kschema to use the local ./data folder
let kschemaTable = null;
try {
  kschema.loadConfig({ dataPath: DATA_DIR });
  kschemaTable = kschema.table("appointments");
} catch (err) {
  console.warn("kschema init warning, using JSON fallback:", err.message);
}

function readRawFallback() {
  try {
    const content = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(content || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRawFallback(records) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), "utf-8");
}

/**
 * Retrieve all appointments via @keshavsoft/kschema
 */
export function getAllAppointments() {
  try {
    if (kschemaTable && typeof kschemaTable.get === "function") {
      const rows = kschemaTable.get();
      if (Array.isArray(rows)) return rows;
    }
  } catch (err) {
    console.warn("kschema.get fallback:", err.message);
  }
  return readRawFallback();
}

/**
 * Generate next sequential appointment number (e.g., APT-001)
 */
function generateAppointmentNumber(existing) {
  let maxNum = 0;
  for (const item of existing) {
    if (typeof item.appointmentNumber === "string") {
      const match = item.appointmentNumber.match(/APT-(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
  }
  return `APT-${String(maxNum + 1).padStart(3, "0")}`;
}

/**
 * Create and persist a new appointment using @keshavsoft/kschema
 */
export function createAppointment({ patientName, mobileNumber }) {
  const all = getAllAppointments();
  const appointmentNumber = generateAppointmentNumber(all);
  const newRecord = {
    appointmentNumber,
    patientName: patientName.trim(),
    mobileNumber: mobileNumber.trim(),
    status: "Waiting",
    createdAt: new Date().toISOString(),
    calledAt: null,
    completedAt: null
  };

  try {
    if (kschemaTable && typeof kschemaTable.insert === "function") {
      const inserted = kschemaTable.insert(newRecord);
      if (inserted && typeof inserted === "object") {
        return inserted;
      }
      // Refresh list to return the newly stored record with auto pk
      const refreshed = getAllAppointments();
      return refreshed.find((r) => r.appointmentNumber === appointmentNumber) || newRecord;
    }
  } catch (err) {
    console.warn("kschema.insert fallback:", err.message);
  }

  newRecord.pk = all.length > 0 ? Math.max(...all.map((r) => Number(r.pk || r.id || 0))) + 1 : 1;
  all.push(newRecord);
  writeRawFallback(all);
  return newRecord;
}

/**
 * Find appointment by primary key or appointmentNumber
 */
export function findAppointment(identifier) {
  const all = getAllAppointments();
  return all.find(
    (item) =>
      String(item.pk ?? item.id ?? "") === String(identifier) ||
      String(item.appointmentNumber) === String(identifier)
  );
}

/**
 * Update an appointment's status (Waiting, Called, Completed)
 */
export function updateAppointmentStatus(identifier, newStatus) {
  const validStatuses = ["Waiting", "Called", "Completed"];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid status. Must be one of: ${validStatuses.join(", ")}`);
  }

  const all = getAllAppointments();
  const target = all.find(
    (item) =>
      String(item.pk ?? item.id ?? "") === String(identifier) ||
      String(item.appointmentNumber) === String(identifier)
  );

  if (!target) return null;

  const now = new Date().toISOString();

  // If calling a new patient, mark any previously 'Called' patient as 'Completed'
  if (newStatus === "Called") {
    for (const item of all) {
      if (item.appointmentNumber !== target.appointmentNumber && item.status === "Called") {
        item.status = "Completed";
        item.completedAt = now;
        persistUpdate(item, all);
      }
    }
    target.calledAt = now;
  } else if (newStatus === "Completed") {
    target.completedAt = now;
  }

  target.status = newStatus;
  persistUpdate(target, all);
  return target;
}

function persistUpdate(record, allRecords) {
  try {
    if (kschemaTable && typeof kschemaTable.update === "function") {
      kschemaTable.update(record);
      return;
    }
  } catch (err) {
    console.warn("kschema.update fallback:", err.message);
  }
  writeRawFallback(allRecords);
}

/**
 * Delete an appointment by identifier
 */
export function deleteAppointment(identifier) {
  const all = getAllAppointments();
  const target = all.find(
    (item) =>
      String(item.pk ?? item.id ?? "") === String(identifier) ||
      String(item.appointmentNumber) === String(identifier)
  );
  if (!target) return false;

  try {
    if (kschemaTable && typeof kschemaTable.delete === "function" && target.pk !== undefined) {
      kschemaTable.delete(target.pk);
      return true;
    }
  } catch (err) {
    console.warn("kschema.delete fallback:", err.message);
  }

  const remaining = all.filter((item) => item.appointmentNumber !== target.appointmentNumber);
  writeRawFallback(remaining);
  return true;
}

/**
 * Get the currently called appointment (supports recovery after browser refresh)
 */
export function getCurrentCalledAppointment() {
  const all = getAllAppointments();
  const called = all
    .filter((item) => item.status === "Called")
    .sort((a, b) => new Date(b.calledAt || 0) - new Date(a.calledAt || 0));
  return called[0] || null;
}
