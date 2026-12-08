function escapeCalendarText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function calendarDate(isoDate) {
  return `${isoDate.replace(/-/g, "")}T090000`;
}

export function createMaintenanceCalendar(reminders, createdAt = new Date()) {
  const events = reminders.filter((reminder) => reminder.dueDate);
  if (!events.length) throw new Error("No hay fechas de mantenimiento para exportar.");

  const stamp = createdAt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JAGE//Mantenimiento//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  events.forEach((reminder) => {
    const summary = `JAGE - ${escapeCalendarText(reminder.label)}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${reminder.id}-${reminder.dueDate}@jage.invalid`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${calendarDate(reminder.dueDate)}`,
      `DTEND:${reminder.dueDate.replace(/-/g, "")}T091500`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${escapeCalendarText("Aviso JAGE. Revisa las alertas configuradas en Calendario.")}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:PT0S",
      `DESCRIPTION:${summary}`,
      "END:VALARM",
      "END:VEVENT",
    );
  });

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
