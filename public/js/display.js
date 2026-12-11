import { renderSpec } from "./domHelper.js";

const cardEl = document.getElementById("now-calling-card");
const numEl = document.getElementById("display-number");
const nameEl = document.getElementById("display-name");
const statusEl = document.getElementById("display-status");
const queueEl = document.getElementById("waiting-queue");
const connEl = document.getElementById("conn-status");
const soundBtn = document.getElementById("toggle-sound-btn");

let soundEnabled = true;
let lastAnnouncedKey = null;

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? "Sound & Voice: ON" : "Sound & Voice: OFF";
  soundBtn.className = soundEnabled ? "btn btn-call" : "btn btn-complete";
  if (soundEnabled) playChime();
});

function playChime() {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 pleasant chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.2, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.45);
    });
  } catch {
    // Browser autoplay policy may require one user click first
  }
}

function speakAnnouncement(apt) {
  if (!soundEnabled || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(
      `Appointment number ${apt.appointmentNumber}, ${apt.patientName}, please proceed to the doctor's room.`
    );
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

function renderCurrent(current, shouldNotify = false) {
  if (!current) {
    numEl.textContent = "---";
    nameEl.textContent = "No appointment called yet";
    statusEl.textContent = "Status: Idle";
    return;
  }

  numEl.textContent = current.appointmentNumber;
  nameEl.textContent = current.patientName;
  statusEl.textContent = `Status: ${current.status}`;

  const key = `${current.appointmentNumber}_${current.calledAt || ""}`;
  if (shouldNotify && key !== lastAnnouncedKey) {
    lastAnnouncedKey = key;
    cardEl.classList.add("pulse");
    setTimeout(() => cardEl.classList.remove("pulse"), 700);
    playChime();
    speakAnnouncement(current);
  }
}

function renderQueue(appointments) {
  const waiting = (appointments || []).filter((a) => a.status === "Waiting");
  queueEl.innerHTML = "";

  if (!waiting.length) {
    queueEl.appendChild(
      renderSpec({
        tagName: "div",
        attributes: { style: "color:#94a3b8;" },
        textContent: "No patients currently waiting."
      })
    );
    return;
  }

  for (const item of waiting) {
    const tile = renderSpec({
      tagName: "div",
      classList: "queue-item",
      children: [
        { tagName: "span", classList: "q-num", textContent: item.appointmentNumber },
        { tagName: "span", classList: "q-name", textContent: item.patientName }
      ]
    });
    queueEl.appendChild(tile);
  }
}

async function recoverState() {
  try {
    const [curRes, allRes] = await Promise.all([
      fetch("/api/appointments/current"),
      fetch("/api/appointments")
    ]);
    const curJson = await curRes.json();
    const allJson = await allRes.json();
    if (curJson.success) renderCurrent(curJson.data, false);
    if (allJson.success) renderQueue(allJson.data);
  } catch {
    // Will retry via WebSocket
  }
}

function connectWS() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${protocol}//${location.host}`);

  ws.onopen = () => {
    connEl.textContent = "Live Connected";
    connEl.className = "conn-pill online";
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.type === "INIT_STATE") {
      renderCurrent(msg.payload.current, false);
      renderQueue(msg.payload.appointments);
    } else if (msg.type === "APPOINTMENT_CALLED") {
      renderCurrent(msg.payload.current, true);
      renderQueue(msg.payload.appointments);
    } else if (msg.payload) {
      renderCurrent(msg.payload.current, false);
      renderQueue(msg.payload.appointments);
    }
  };

  ws.onclose = () => {
    connEl.textContent = "Reconnecting...";
    connEl.className = "conn-pill";
    setTimeout(connectWS, 2500);
  };
}

recoverState();
connectWS();
