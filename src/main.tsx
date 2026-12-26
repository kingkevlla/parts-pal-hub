import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerOfflinePages } from "./lib/offlinePages";

createRoot(document.getElementById("root")!).render(<App />);
void registerOfflinePages();
