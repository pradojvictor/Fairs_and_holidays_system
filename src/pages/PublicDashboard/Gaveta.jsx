// Gaveta de detalhes do portal do colaborador. Fica presa embaixo mostrando só o cabeçalho,
// sem esconder o calendário. Sobe por cima dele quando a pessoa arrasta o puxador para cima ou
// toca no cabeçalho; desce arrastando para baixo, tocando de novo ou tocando fora. Aberta, a
// lista rola por dentro da gaveta, e não a página inteira.
//
// A gaveta e o fundo escuro são desenhados direto no <body> (portal): a página do portal usa
// backdrop-filter, e isso faria o `position: fixed` valer em relação à página, não à tela — a
// gaveta escondida esticaria a página por baixo.
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './Gaveta.css';

// Menos que isto é toque, não arrasto.
const MOVER_ANTES_DE_ARRASTAR = 6;
// Arrastou mais que isto (px), ou deu um peteleco mais rápido que isto (px/ms): a gaveta vai.
const ARRASTO_DECIDE = 60;
const VELOCIDADE_DECIDE = 0.5;

export default function Gaveta({ aberta, onMudar, titulo, resumo, children }) {
  const gavetaRef = useRef(null);
  const topoRef = useRef(null);
  const espacoRef = useRef(null);
  const espiar = useRef(150);
  const gesto = useRef(null);
  const ignorarClique = useRef(false);
  // Durante o arrasto: { dy, curso } — curso é a distância entre fechada e aberta.
  const [arrasto, setArrasto] = useState(null);

  // Quanto da gaveta aparece fechada: o cabeçalho inteiro (muda com o texto e com a largura).
  // Medido antes da primeira pintura e escrito direto no estilo — esperar o React redesenhar
  // deixava, por um instante, um pedaço da lista aparecendo embaixo.
  useLayoutEffect(() => {
    const topo = topoRef.current;
    if (!topo) return undefined;
    const aplicar = () => {
      espiar.current = Math.ceil(topo.getBoundingClientRect().height);
      gavetaRef.current?.style.setProperty('--espiar', `${espiar.current}px`);
      if (espacoRef.current) espacoRef.current.style.height = `${espiar.current}px`;
    };
    aplicar();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(aplicar);
    observador.observe(topo);
    return () => observador.disconnect();
  }, []);

  const aoApertar = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ignorarClique.current = false;
    const curso = Math.max(0, (gavetaRef.current?.offsetHeight || 0) - espiar.current);
    gesto.current = { id: e.pointerId, y: e.clientY, t: performance.now(), arrastando: false, curso };
    // Prende o ponteiro já no toque: com mouse, o movimento seguinte acontece fora do cabeçalho
    // (em cima do calendário) e nunca chegaria aqui. O dedo já vem preso por padrão.
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Navegador que recusa prender o ponteiro: o arrasto segue, só sem a captura.
    }
  };

  const aoMover = (e) => {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    const dy = e.clientY - g.y;
    if (!g.arrastando) {
      if (Math.abs(dy) < MOVER_ANTES_DE_ARRASTAR) return;
      g.arrastando = true;
    }
    setArrasto({ dy, curso: g.curso });
  };

  const aoSoltar = (e) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g || !g.arrastando) return; // foi toque: quem decide é o clique
    ignorarClique.current = true;
    const dy = e.clientY - g.y;
    const velocidade = dy / Math.max(1, performance.now() - g.t);
    let abrir = aberta;
    if (dy < -ARRASTO_DECIDE || velocidade < -VELOCIDADE_DECIDE) abrir = true;
    else if (dy > ARRASTO_DECIDE || velocidade > VELOCIDADE_DECIDE) abrir = false;
    setArrasto(null);
    if (abrir !== aberta) onMudar(abrir);
  };

  const aoCancelar = () => {
    gesto.current = null;
    setArrasto(null);
  };

  const aoClicar = () => {
    if (ignorarClique.current) {
      ignorarClique.current = false;
      return;
    }
    onMudar(!aberta);
  };

  const aoTeclar = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onMudar(!aberta);
    }
    if (e.key === 'Escape' && aberta) onMudar(false);
  };

  // Enquanto arrasta, a gaveta segue o dedo (sem animação), sem passar de aberta nem de fechada.
  let estiloArrasto;
  let opacidadeFundo;
  if (arrasto) {
    const base = aberta ? 0 : arrasto.curso;
    const posicao = Math.min(arrasto.curso, Math.max(0, base + arrasto.dy));
    estiloArrasto = { transform: `translateY(${posicao}px)`, transition: 'none' };
    opacidadeFundo = arrasto.curso ? 1 - posicao / arrasto.curso : 1;
  }

  return (
    <>
      {/* Reserva embaixo da página o espaço do cabeçalho da gaveta: o calendário não fica atrás dela. */}
      <div ref={espacoRef} className="gaveta-espaco" aria-hidden="true" />
      {createPortal(<>
      <div
        className={`gaveta-fundo ${aberta ? 'visivel' : ''}`}
        style={arrasto ? { opacity: opacidadeFundo, visibility: 'visible', transition: 'none' } : undefined}
        onClick={() => onMudar(false)}
        aria-hidden="true"
      />
      <section
        ref={gavetaRef}
        className={`gaveta ${aberta ? 'aberta' : ''}`}
        style={estiloArrasto}
        aria-label="Detalhes da escala"
      >
        <div
          ref={topoRef}
          className="gaveta-topo"
          role="button"
          tabIndex={0}
          aria-expanded={aberta}
          aria-label={aberta ? 'Fechar os detalhes' : 'Abrir os detalhes: arraste para cima ou toque'}
          onPointerDown={aoApertar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoCancelar}
          onClick={aoClicar}
          onKeyDown={aoTeclar}
        >
          <div className="gaveta-puxador" />
          <div className="drawer-title-row">
            <h3 className="drawer-date-title">{titulo}</h3>
            <span className="btn-expand-drawer">{aberta ? 'Fechar ▼' : 'Ver detalhes ▲'}</span>
          </div>
          {resumo && <p className="drawer-summary">{resumo}</p>}
        </div>
        <div className="gaveta-conteudo">{children}</div>
      </section>
      </>, document.body)}
    </>
  );
}
