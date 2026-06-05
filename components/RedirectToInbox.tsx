"use client";

import { useEffect } from "react";

export default function RedirectToInbox() {
  useEffect(() => {
    window.location.replace("/inbox");
  }, []);
  return null;
}
