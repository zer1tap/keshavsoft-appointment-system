import { renderSpec } from "./domHelper.js";

const form = document.getElementById("register-form");
const nameInput = document.getElementById("patientName");
const mobileInput = document.getElementById("mobileNumber");
const feedback = document.getElementById("form-feedback");
const tbody = document.getElementById("appointments-tbody");

const statWaiting = document.getElementById("stat-waiting");
const statCalled = document.getElementById("stat-called");
const statCompleted = document.getElementById("stat-completed");

function showFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.className = `alert ${isError ? "alert-error" : "alert-success"}`;
  setTimeout(() => {
    feedback.className = "alert";
  }, 4000);
}

function renderAppointments(appointments) {
  const waiting = appointments.filter((a) => a.status === "Waiting").length;
  const called = appointments.filter((a) => a.status === "Called").length;
  const completed = appointments.filter((a) => a.status === "Completed").length;

  statWaiting.textContent = waiting;
  statCalled.textContent = called;
  statCompleted.textContent = completed;

  tbody.innerHTML = "";

  if (!appointments.length) {
    const emptyRow = renderSpec({
      tagName: "tr",
      children: [
        {
          tagName: "td",
          attributes: { colspan: "5", style: "text-align:center; color:#64748b;" },
          textContent: "No appointments registered yet."
        }
      ]
    });
    tbody.appendChild(emptyRow);
    return;
  }

  for (const apt of appointments) {
    const statusClass = `badge badge-${apt.status.toLowerCase()}`;
    const id = apt.appointmentNumber;

    const row = renderSpec({
      tagName: "tr",
      children: [
        { tagName: "td", children: [{ tagName: "strong", textContent: apt.appointmentNumber }] },
        { tagName: "td", textContent: apt.patientName },
        { tagName: "td", textContent: apt.mobileNumber },
        {
          tagName: "td",
          children: [{ tagName: "span", classList: statusClass, textContent: apt.status }]
        },
        {
          tagName: "td",
          children: [
            {
              tagName: "div",
              classList: "btn-group",
              children: [
                {
                  tagName: "button",
                  classList: "btn btn-call",
                  textContent: "Call",
                  attributes: { type: "button", "data-action": "Called", "data-id": id }
                },
                {
                  tagName: "button",
                  classList: "btn btn-complete",
                  textContent: "Complete",
                  attributes: { type: "button", "data-action": "Completed", "data-id": id }
                },
                {
                  tagName: "button",
                  classList: "btn btn-wait",
                  textContent: "Waiting",
                  attributes: { type: "button", "data-action": "Waiting", "data-id": id }
                },
                {
                  tagName: "button",
                  classList: "btn btn-delete",
                  textContent: "Delete",
                  attributes: { type: "button", "data-action": "DELETE", "data-id": id }
                }
              ]
            }
          ]
        }
      ]
    });

    tbody.appendChild(row);
  }
}

async function fetchAppointments() {
  const res = await fetch("/api/appointments");
  const json = await res.json();
  if (json.success) {
    renderAppointments(json.data);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const patientName = nameInput.value.trim();
  const mobileNumber = mobileInput.value.trim();

  try {
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patientName, mobileNumber })
    });
    const json = await res.json();

    if (!res.ok || !json.success) {
      showFeedback(json.error || "Registration failed.", true);
      return;
    }

    showFeedback(`Registered ${json.data.patientName} as ${json.data.appointmentNumber}`);
    form.reset();
    await fetchAppointments();
  } catch {
    showFeedback("Network error while registering patient.", true);
  }
});

tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const action = btn.getAttribute("data-action");
  const id = btn.getAttribute("data-id");

  if (action === "DELETE") {
    await fetch(`/api/appointments/${encodeURIComponent(id)}`, { method: "DELETE" });
    await fetchAppointments();
    return;
  }

  await fetch(`/api/appointments/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: action })
  });
  await fetchAppointments();
});

// Connect WebSocket so multiple doctor tabs stay synced
function connectWS() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${protocol}//${location.host}`);

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.payload && Array.isArray(msg.payload.appointments)) {
      renderAppointments(msg.payload.appointments);
    }
  };

  ws.onclose = () => setTimeout(connectWS, 3000);
}

fetchAppointments();
connectWS();
