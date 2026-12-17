import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { Application, Container, Graphics } from "pixi.js";
import { aoCarregarTextura } from "./texturas";

/** As camadas do Pixi, de baixo para cima. */
export type Camadas = {
  /** No plano do chão (mesma matriz do desenho do chão): marcas da luta, brilho da água, respingos, neblina, trilha. */
  chaoFx: Container; marcas: Graphics; agua: Graphics; respingos: Graphics; nevoeiro: Container; trilha: Graphics;
  /** Tudo que fica em pé, ordenado pela profundidade. */
  emPe: Container;
  /** Faíscas e partículas. */
  fx: Container;
  /** Chuva e neve caindo por cima de tudo. */
  ceu: Container; chuva: Graphics;
};

/**
 * Cria o Pixi uma vez dentro de `hospede` e chama `quadro` a cada quadro.
 * Também redesenha quando uma textura termina de carregar.
 */
export function usePixi(hospede: RefObject<HTMLDivElement>, quadro: MutableRefObject<() => void>, aoDesmontar: () => void) {
  const app = useRef<Application | null>(null);
  const camadas = useRef<Camadas | null>(null);
  const [pronto, setPronto] = useState(false);
  const [, setVersaoTex] = useState(0);

  useEffect(() => {
    let vivo = true;
    const a = new Application();
    a.init({ backgroundAlpha: 0, antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, resizeTo: hospede.current! })
      .then(async () => {
        if (!vivo) { a.destroy(true); return; }
        await document.fonts?.ready;
        hospede.current!.appendChild(a.canvas);
        const emPe = new Container();
        emPe.sortableChildren = true;
        const fx = new Container();
        const chaoFx = new Container();
        // marcas da luta no chão (queimado, gelo, sangue, pegadas), por baixo de tudo
        const marcas = new Graphics();
        const agua = new Graphics();
        agua.blendMode = "add";
        chaoFx.addChild(marcas, agua);
        // clima: respingos e bancos de neblina deitados no chão; chuva e neve caindo por cima de tudo
        const respingos = new Graphics();
        const nevoeiro = new Container();
        // trilha do movimento (por onde ele vai passar), por cima do chão e debaixo dos bonecos
        const trilha = new Graphics();
        chaoFx.addChild(respingos, nevoeiro, trilha);
        const ceu = new Container();
        const chuva = new Graphics();
        ceu.addChild(chuva);
        a.stage.addChild(chaoFx, emPe, fx, ceu);
        app.current = a;
        camadas.current = { emPe, fx, chaoFx, agua, nevoeiro, respingos, ceu, chuva, marcas, trilha };
        a.ticker.add(() => quadro.current());
        setPronto(true);
      });
    aoCarregarTextura(() => setVersaoTex((v) => v + 1));
    return () => {
      vivo = false;
      aoCarregarTextura(null);
      if (app.current) { app.current.destroy(true, { children: true }); app.current = null; }
      aoDesmontar();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { app, camadas, pronto };
}
