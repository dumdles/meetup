"use client";
import { useId } from "react";

/** "Protect with a PIN" switch, plus the 4-digit box when it's on. */
export function PinField({ on, setOn, pin, setPin }: { on: boolean; setOn: (v: boolean) => void; pin: string; setPin: (v: string) => void }) {
  const id = useId();
  return (
    <div className="card" style={{ background: "var(--surface-2)", padding: 16, gap: 12 }}>
      <div className="row spread">
        <div className="stack" style={{ gap: 2 }}>
          <span id={`${id}-l`} style={{ fontWeight: 600 }}>
            Protect with a PIN
          </span>
          <span className="tiny muted">Optional. Stops others from editing your times or using your name.</span>
        </div>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={on}
          aria-labelledby={`${id}-l`}
          onClick={() => {
            setOn(!on);
            if (on) setPin("");
          }}
        />
      </div>
      {on && (
        <div className="field fade-in">
          <label htmlFor={`${id}-pin`} className="small">
            Choose a 4-digit PIN
          </label>
          <input
            id={`${id}-pin`}
            className="input pin-input"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="••••"
          />
        </div>
      )}
    </div>
  );
}
