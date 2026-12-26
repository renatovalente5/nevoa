// NEVOA — o comportamento das páginas: cabeçalho, menu, vídeos, antes e depois, pedido de orçamento e entradas.
/* As visitas do site: a página e de onde se veio, sem cookies nem nada guardado no browser. Recarregar ou voltar atrás não é outra visita. */
try { if (!navigator.webdriver) navigator.sendBeacon('/visita', JSON.stringify({ c: location.pathname, o: /^(reload|back_forward)$/.test((performance.getEntriesByType('navigation')[0] || {}).type) ? location.hostname : document.referrer ? new URL(document.referrer).hostname : '' })); } catch (e) { /* contar nunca estraga a página */ }

(() => {
  const html = document.documentElement;
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- cabeçalho: linha por baixo (e fundo, por cima da capa) quando se desce ----------
  const topo = document.querySelector('[data-topo]');
  if (topo) {
    const ver = () => topo.classList.toggle('e-descida', scrollY > 8);
    ver();
    addEventListener('scroll', ver, { passive: true });
  }

  // ---------- menu de ecrã inteiro (telemóvel) ----------
  const botao = document.querySelector('[data-menu-botao]');
  const menu = document.querySelector('[data-menu]');
  if (botao && menu) {
    const rotulo = botao.querySelector('[data-menu-rotulo]');
    const fora = [document.querySelector('main'), document.querySelector('.rodape'), document.querySelector('.propostas')].filter(Boolean);
    const abrir = () => {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('abrir'));
      botao.setAttribute('aria-expanded', 'true');
      rotulo.textContent = 'Fechar o menu';
      html.classList.add('menu-aberto');
      topo && topo.classList.add('com-menu');
      fora.forEach((el) => { el.inert = true; });
      const primeiro = menu.querySelector('a');
      primeiro && primeiro.focus({ preventScroll: true });
    };
    const fechar = (devolver = true) => {
      if (menu.hidden) return;
      menu.hidden = true;
      menu.classList.remove('abrir');
      botao.setAttribute('aria-expanded', 'false');
      rotulo.textContent = 'Abrir o menu';
      html.classList.remove('menu-aberto');
      topo && topo.classList.remove('com-menu');
      fora.forEach((el) => { el.inert = false; });
      devolver && botao.focus({ preventScroll: true });
    };
    botao.addEventListener('click', () => (menu.hidden ? abrir() : fechar()));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) fechar(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) fechar(); });
    matchMedia('(min-width: 960px)').addEventListener('change', (e) => { if (e.matches) fechar(false); });
    addEventListener('pageshow', (e) => { if (e.persisted) fechar(false); });
  }

  // ---------- vídeos: só depois do load, só quando se vêem; botão de pausa ----------
  const videos = [...document.querySelectorAll('[data-video]')];
  const ligarVideos = () => {
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        const v = e.target.querySelector('video');
        if (e.isIntersecting && !v.dataset.parado) {
          if (!v.src) { v.src = v.dataset.src; v.load(); }
          v.play().catch(() => {});
        } else if (!e.isIntersecting && !v.paused) v.pause();
      }
    }, { threshold: 0.15 }) : null;
    for (const caixa of videos) {
      const v = caixa.querySelector('video');
      const b = caixa.querySelector('[data-video-botao]');
      const r = caixa.querySelector('[data-video-rotulo]');
      const marcar = (parado) => { b.setAttribute('aria-pressed', String(parado)); r.textContent = parado ? 'Reproduzir o vídeo' : 'Pausar o vídeo'; };
      if (reduzir.matches) { v.dataset.parado = '1'; marcar(true); }
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (v.dataset.parado) {
          delete v.dataset.parado; marcar(false);
          if (!v.src) { v.src = v.dataset.src; v.load(); }
          v.play().catch(() => {});
        } else { v.dataset.parado = '1'; v.pause(); marcar(true); }
      });
      io ? io.observe(caixa) : (!v.dataset.parado && (v.src = v.dataset.src, v.play().catch(() => {})));
    }
  };
  if (videos.length) {
    if (document.readyState === 'complete') setTimeout(ligarVideos, 150);
    else addEventListener('load', () => setTimeout(ligarVideos, 150), { once: true });
  }

  // ---------- antes e depois: abas (setas do teclado, como manda o padrão ARIA) ----------
  for (const grupo of document.querySelectorAll('[data-abas]')) {
    const abas = [...grupo.querySelectorAll('[role="tab"]')];
    const escolher = (aba, focar) => {
      for (const a of abas) {
        const sel = a === aba;
        a.setAttribute('aria-selected', String(sel));
        a.tabIndex = sel ? 0 : -1;
        document.getElementById(a.getAttribute('aria-controls')).hidden = !sel;
      }
      focar && aba.focus();
      aba.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduzir.matches ? 'auto' : 'smooth' });
    };
    abas.forEach((a, i) => {
      a.addEventListener('click', () => escolher(a, false));
      a.addEventListener('keydown', (e) => {
        const k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: abas.length - 1 - i }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        escolher(abas[(i + k + abas.length) % abas.length], true);
      });
    });
  }

  // ---------- pedido de orçamento: a mensagem já escrita, pelo WhatsApp ou por email ----------
  const form = document.querySelector('[data-pedido]');
  if (form) {
    const erro = form.querySelector('[data-pedido-erro]');
    const escolherPeloEndereco = () => {
      const m = location.hash.match(/^#pedido-([a-z]+)$/);
      if (!m) return;
      const r = form.querySelector(`input[data-tipo="${m[1]}"]`);
      if (r) r.checked = true;
      form.scrollIntoView({ block: 'start' });
    };
    escolherPeloEndereco();
    addEventListener('hashchange', escolherPeloEndereco);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const dados = new FormData(form);
      const nome = String(dados.get('nome') || '').trim();
      if (!nome) {
        erro.hidden = false;
        form.querySelector('[name="nome"]').focus();
        return;
      }
      erro.hidden = true;
      const servico = String(dados.get('servico') || '');
      const local = String(dados.get('localidade') || '').trim();
      const msg = String(dados.get('mensagem') || '').trim();
      const linhas = [`Olá! Sou ${nome} e gostava de pedir um orçamento à NEVOA.`, '', `Serviço: ${servico}`];
      if (local) linhas.push(`Localidade: ${local}`);
      if (msg) linhas.push('', msg);
      const texto = linhas.join('\n');
      const canal = e.submitter && e.submitter.value;
      if (canal === 'whatsapp' && form.dataset.whatsapp) {
        location.href = `https://wa.me/${form.dataset.whatsapp}?text=${encodeURIComponent(texto)}`;
      } else {
        location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Pedido de orçamento — ' + servico)}&body=${encodeURIComponent(texto)}`;
      }
    });
  }

  // ---------- entradas ao descer (só abaixo do primeiro ecrã; filas que deslizam entram inteiras) ----------
  if (!reduzir.matches && 'IntersectionObserver' in window) {
    const ALVOS = '.seccao__cab, .servico-cartao, .espacos, .tabela-divisoes, .ad-bloco__texto, .ad, .casa__foto, .casa__texto, .cartao, .lista-check li, .passo, .dividido__media, .faixa, .contacto, .pedido, .peca, .rodape__grelha > *';
    const io = new IntersectionObserver((entradas) => {
      let n = 0;
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        el.style.setProperty('--d', `${Math.min(n++, 6) * 0.08}s`);
        el.classList.add('visivel');
        io.unobserve(el);
        const fim = (ev) => {
          if (ev.target !== el || ev.propertyName !== 'opacity') return;
          el.classList.remove('revelar', 'visivel'); el.style.removeProperty('--d');
          el.removeEventListener('transitionend', fim);
        };
        el.addEventListener('transitionend', fim);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const el of document.querySelectorAll(ALVOS)) {
      if (el.parentElement.closest(ALVOS)) continue;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight || r.width === 0) continue;
      el.classList.add('revelar');
      io.observe(el);
    }
  }
})();

/* ——— assinatura-r-digital 1.2.0: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari via-se a cor da página, e a faixa parecia cortada. O Safari pinta essa zona com a cor do que estiver fixo no
   fundo do ecrã: quando a faixa lá chega, aparece dentro dela uma tira de 8 px da mesma cor, por baixo das letras, que não se nota, e a faixa segue
   até ao fim. O fundo da página não se muda, porque o Safari usa-o também na faixa da hora. Num rodapé em cartão, com margem aos lados, não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-vista enquanto a faixa está no ecrã: o que o site tiver preso ao fundo (WhatsApp, voltar ao
   topo) desvia-se dela com uma regra na folha dele. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var faixa = document.querySelector('.assinatura-rd'), tira, espera = false;
  if (!faixa || !window.IntersectionObserver) return;
  new IntersectionObserver(function (es) { document.documentElement.classList.toggle('assinatura-rd-vista', es[es.length - 1].isIntersecting); }).observe(faixa);
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return;
  // a cor da faixa tal como se vê: o véu dela por cima do que tiver atrás
  function cor() {
    var soma = [0, 0, 0], falta = 1, e, c, n, k, i;
    for (e = faixa; falta > .001; e = e && e.parentElement) {
      c = e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)';
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // o que está fixo no ecrã e a esbater-se: a barrinha das propostas, o aviso dos cookies, o botão do WhatsApp
  function aSair() {
    return (document.getAnimations ? document.getAnimations() : []).filter(function (a) {
      return a.transitionProperty && a.playState === 'running' && a.effect && a.effect.target && getComputedStyle(a.effect.target).position === 'fixed';
    });
  }
  function entrar() {
    var saem = aSair();
    if (!saem.length) { espera = false; ver(true); return; }
    Promise.all(saem.map(function (a) { return a.finished.catch(function () {}); })).then(function () { requestAnimationFrame(entrar); });
  }
  function ver(agora) {
    // a faixa cobre a tira e fecha a página. Não se pergunta se ela chega ao fundo do ecrã: no regresso do ressalto ainda não chegou, e a cor piscava
    var f = faixa.getBoundingClientRect(), t = tira.getBoundingClientRect(),
      quer = f.top <= t.top + .5 && f.bottom + scrollY >= document.documentElement.scrollHeight - 1 && f.width >= t.width - 1;
    if (quer === (tira.style.visibility === 'visible')) return;
    // para entrar, espera dois desenhos do ecrã e que saia o que se está a esbater: com a sombra dele por cima, o Safari ficava na cor da página e não relia
    if (quer && agora !== true) { if (!espera) { espera = true; requestAnimationFrame(function () { requestAnimationFrame(entrar); }); } return; }
    if (quer) tira.style.backgroundColor = cor();
    tira.style.visibility = quer ? 'visible' : '';
  }
  tira = document.createElement('i'); tira.className = 'assinatura-rd__tira'; tira.setAttribute('aria-hidden', 'true'); faixa.appendChild(tira);
  new IntersectionObserver(ver, { threshold: [0, .2, .4, .6, .8, 1] }).observe(faixa);
  addEventListener('scroll', ver, { passive: true }); addEventListener('resize', ver);
})();
/* ——— fim da assinatura-r-digital ——— */
