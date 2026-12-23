"use client";

interface Time24SelectProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  ariaLabel?: string;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

export function Time24Select({ id, value, onChange, ariaLabel }: Time24SelectProps) {
  const [rawH = "10", rawM = "30"] = value.split(":");
  const hh = HOURS.includes(rawH.padStart(2, "0")) ? rawH.padStart(2, "0") : "10";
  const mm = MINUTES.includes(rawM.padStart(2, "0")) ? rawM.padStart(2, "0") : "00";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
      role="group"
      aria-label={ariaLabel || "Pilih jam 24 jam"}
    >
      <select
        id={id}
        className="inputControl"
        style={{ flex: 1, minWidth: 0 }}
        value={hh}
        aria-label="Jam (00 sampai 23)"
        onChange={(e) => onChange(`${e.target.value}:${mm}`)}
      >
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h} (Jam)
          </option>
        ))}
      </select>
      <span style={{ fontWeight: 700, color: "var(--espresso-ink)", fontSize: "1.1rem" }}>:</span>
      <select
        id={`${id}-min`}
        className="inputControl"
        style={{ flex: 1, minWidth: 0 }}
        value={mm}
        aria-label="Menit (00 sampai 59)"
        onChange={(e) => onChange(`${hh}:${e.target.value}`)}
      >
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m} (Menit)
          </option>
        ))}
      </select>
    </div>
  );
}
