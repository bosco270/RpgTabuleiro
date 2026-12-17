import { Inicio } from "./componentes/Inicio";
import { Raiz } from "./componentes/Conta";
import { MesaTela } from "./componentes/mesa/MesaTela";

export default function App() {
  // a Raiz cuida do login, do convite e das páginas da conta; o resto é o início ou uma mesa
  return <Raiz>{() => {
    const m = location.pathname.match(/^\/mesa\/([a-z0-9]+)/i);
    if (!m) return <Inicio />;
    return <MesaTela mesaId={m[1].toLowerCase()} />;
  }}</Raiz>;
}
