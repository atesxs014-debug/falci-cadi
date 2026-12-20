import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./stil.css";
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

// Ana ekrana eklenince uygulama gibi açılması için (yalnızca yayındaki sürümde).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("/panel/sw.js", { scope: "/panel/" }).catch(() => {}));
}
