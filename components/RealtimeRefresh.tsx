"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Subscribes to Butterbase realtime (anonymous — no secret) and refreshes the
// server-rendered list when tickets/drafts change. Shows a small live indicator.
export default function RealtimeRefresh({ appId }: { appId?: string }) {
  const router = useRouter();
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!appId) return;
    let ws: WebSocket | null = null;
    let closed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      ws = new WebSocket(`wss://api.butterbase.ai/v1/${appId}/realtime`);
      ws.onmessage = (ev) => {
        let msg: { type?: string };
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === "connected") {
          setLive(true);
          for (const table of ["tickets", "drafts"]) {
            ws?.send(JSON.stringify({ type: "subscribe", table }));
          }
        } else if (msg.type === "change") {
          router.refresh();
        }
      };
      ws.onclose = () => {
        setLive(false);
        if (!closed) retry = setTimeout(connect, 3000);
      };
      ws.onerror = () => {
        try {
          ws?.close();
        } catch {
          /* ignore */
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      try {
        ws?.close();
      } catch {
        /* ignore */
      }
    };
  }, [appId, router]);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
      <span
        className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-slate-300"} ${live ? "animate-pulse" : ""}`}
      />
      {live ? "Live" : "Connecting…"}
    </span>
  );
}
