"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  onComplete: (code: string) => void;
};

/**
 * Six-box one-time-code input.
 * Handles typing, backspace, arrow keys, paste, and SMS autofill (autocomplete="one-time-code").
 * To clear it after a wrong code, remount it with a new `key`.
 */
export function OtpInput({ length = 6, disabled, invalid, onComplete }: Props) {
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (digits.every(Boolean)) onComplete(digits.join(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits]);

  function fill(start: number, raw: string) {
    const chars = raw.replace(/\D/g, "").slice(0, length - start).split("");
    if (!chars.length) return;
    setDigits((prev) => {
      const next = [...prev];
      chars.forEach((c, k) => (next[start + k] = c));
      return next;
    });
    refs.current[Math.min(start + chars.length, length - 1)]?.focus();
  }

  function onChange(i: number, value: string) {
    if (!value) {
      setDigits((p) => p.map((d, k) => (k === i ? "" : d)));
      return;
    }
    fill(i, value);
  }

  function onKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      setDigits((p) => p.map((d, k) => (k === i - 1 ? "" : d)));
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < length - 1) {
      refs.current[i + 1]?.focus();
    }
  }

  return (
    <div className={"au-otp" + (invalid ? " invalid" : "")} role="group" aria-label="6-digit verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          className={d ? "filled" : ""}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1} of ${length}`}
          onChange={(e) => onChange(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={(e) => {
            e.preventDefault();
            fill(0, e.clipboardData.getData("text"));
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}