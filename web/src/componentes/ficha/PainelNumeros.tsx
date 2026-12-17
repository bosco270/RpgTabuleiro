import { DICA_ATR, NOME_ATR, SEIS, SIGLA, sinal } from "../../jogo/dnd";
import type { AtributoDnd } from "../../tipos";
import { TestesMorte } from "../Dnd";
import type { Ficha } from "./tipos";

const chave = (a: AtributoDnd) => a.toLowerCase() as "for";

/** A coluna da esquerda: os números de combate e os 6 atributos com a salvaguarda (● = proficiente). */
export function PainelNumeros({ p, chamar, podeMexer, emCombate }: Ficha) {
  const c = p.dnd2, f = p.dnd;
  const livres = c.pontosLivres ?? 0;
  const podeDistribuir = podeMexer && !emCombate;
  const vidaFracao = Math.max(0, Math.min(1, p.vidaAtual / Math.max(1, p.calc.vidaMax)));
  return (
    <section className="ficha-numeros-col" aria-label="Números do personagem">
      <div className="ficha-vida" title="Vida atual / máxima">
        <span className="ficha-vida-barra"><span style={{ width: `${vidaFracao * 100}%` }} /></span>
        <strong>❤ {p.vidaAtual}<small>/{p.calc.vidaMax}</small></strong>
        {(p.vidaTemp ?? 0) > 0 && <small className="ficha-vida-temp" title="Vida temporária: apanha antes e some no fim do combate">+{p.vidaTemp} temp.</small>}
      </div>
      <dl className="ficha-stats">
        <div title="Classe de Armadura: o d20 do atacante precisa chegar nisso"><dt>🛡️ CA</dt><dd>{c.ca}</dd></div>
        <div title="Somado ao d20 para ver quem age primeiro"><dt>⚡ Iniciativa</dt><dd>{sinal(c.iniciativa)}</dd></div>
        <div title="Casas por turno"><dt>👣 Anda</dt><dd>{f.deslocamento}</dd></div>
        <div title="Bônus de proficiência: soma no que o personagem sabe fazer"><dt>Proficiência</dt><dd>{sinal(c.prof)}</dd></div>
        <div title="Bônus no d20 do ataque com a arma"><dt>⚔️ Acerto</dt><dd>{sinal(c.acertoArma)}</dd></div>
        <div title="Dificuldade para resistir às magias dele"><dt>✨ CD</dt><dd>{c.cd}</dd></div>
      </dl>
      {livres > 0 && (
        <p className={`ficha-pontos ${podeDistribuir ? "" : "travado"}`}>
          {livres} ponto{livres > 1 ? "s" : ""} para distribuir{podeDistribuir ? ": clique no +" : " (fora do combate)"}
        </p>
      )}
      <ul className="ficha-atributos">
        {SEIS.map((a) => {
          const prof = f.resistencias.includes(a);
          return (
            <li key={a} title={`${NOME_ATR[a]}: ${DICA_ATR[a]}\nSalvaguarda ${sinal(c.resist[a])}${prof ? " (proficiente)" : ""}`}>
              <span className="atr-sigla">{SIGLA[a]}</span>
              <strong className="atr-mod">{sinal(c.mods[a])}</strong>
              <small className="atr-valor">{f[chave(a)]}</small>
              <span className={`atr-salva ${prof ? "prof" : ""}`} aria-label={`Salvaguarda ${sinal(c.resist[a])}${prof ? ", proficiente" : ""}`}>
                {prof ? "●" : "○"} {sinal(c.resist[a])}
              </span>
              {livres > 0 && podeDistribuir && (
                <button type="button" className="mais-ponto" disabled={f[chave(a)] >= 20} aria-label={`Pôr 1 ponto em ${NOME_ATR[a]}`}
                  onClick={() => chamar("POST", `/personagens/${p.id}/atributo`, { atributo: a })}>+</button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="sutil ficha-legenda">● salvaguarda proficiente</p>
      {c.caido && <TestesMorte f={f} />}
    </section>
  );
}
