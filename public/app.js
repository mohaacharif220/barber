const form = document.getElementById("booking-form");
const timeSelect = document.getElementById("time");
const message = document.getElementById("form-message");
const dateInput = document.getElementById("date");

const OPEN_TIME = "10:00";
const CLOSE_TIME = "21:30";
const SLOT_MINUTES = 35;

const parseTimeToMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

const formatTime = (minutes) => {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
};

const buildSlots = () => {
  const openMinutes = parseTimeToMinutes(OPEN_TIME);
  const closeMinutes = parseTimeToMinutes(CLOSE_TIME);
  const lastStart = closeMinutes - SLOT_MINUTES;

  timeSelect.innerHTML = "";

  for (let current = openMinutes; current <= lastStart; current += SLOT_MINUTES) {
    const option = document.createElement("option");
    option.value = formatTime(current);
    option.textContent = option.value;
    timeSelect.appendChild(option);
  }
};

const isTuesday = (dateStr) => {
  if (!dateStr) return false;
  const date = new Date(`${dateStr}T00:00:00`);
  return date.getDay() === 2;
};

const setMessage = (text, status) => {
  message.textContent = text;
  message.className = `form-message ${status}`;
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  if (isTuesday(payload.date)) {
    setMessage("Los martes no se aceptan reservas.", "error");
    return;
  }

  try {
    setMessage("Procesando reserva...", "");
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok) {
      setMessage(result.message || "No se pudo registrar la reserva.", "error");
      return;
    }

    setMessage(`Reserva confirmada. Número de cita: ${result.bookingNumber}`, "success");
    form.reset();
  } catch (error) {
    setMessage("No se pudo conectar con el servidor.", "error");
  }
});

dateInput.addEventListener("change", () => {
  if (isTuesday(dateInput.value)) {
    setMessage("Los martes no se aceptan reservas.", "error");
  } else {
    setMessage("", "");
  }
});

buildSlots();
