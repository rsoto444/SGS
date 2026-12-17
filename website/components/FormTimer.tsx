"use client";
// Sits inside each form. Tells /api/lead how long the form was open before Send
// was pressed: a script that submits in under 3 seconds is not a person.
// No JavaScript in the browser means no timer, and that is never held against a sender.
import { useEffect, useRef } from "react";

export default function FormTimer() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const start = performance.now();
    const form = ref.current?.closest("form");
    if (!form) return;
    const onSubmit = () => {
      if (ref.current) ref.current.value = String(Math.round(performance.now() - start));
    };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, []);
  return <input ref={ref} type="hidden" name="fs_e" defaultValue="" />;
}
