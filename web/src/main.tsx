import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/alegreya/latin-500.css";
import "@fontsource/alegreya/latin-700.css";
import "@fontsource/alegreya/latin-800.css";
import "@fontsource/alegreya/latin-500-italic.css";
import "@fontsource/alegreya-sans/latin-400.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./estilo.css";

// tema escolhido (padrão: noite)
try { document.documentElement.dataset.tema = localStorage.getItem("rpg-tabuleiro:tema") ?? "noite"; }
catch { document.documentElement.dataset.tema = "noite"; }
import App from "./App";
import { Protecao } from "./componentes/Protecao";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Protecao>
      <App />
    </Protecao>
  </React.StrictMode>
);
