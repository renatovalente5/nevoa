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

/* ——— assinatura-r-digital 1.3.1: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari via-se a cor da página, e a faixa parecia cortada. O Safari pinta essa zona com a cor do que estiver fixo no
   fundo do ecrã, mas não a lê enquanto a página ressalta no fim: por isso a cor entra mal o rodapé lá chega, numa tira de 12 px, e já está certa quando
   a faixa aparece. Por baixo da faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Noutros programas do iPhone, sem essa zona, a tira só
   entra quando a faixa a tapa. O fundo da página não se muda, porque o Safari usa-o também na faixa da hora. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, faixa = document.querySelector('.assinatura-rd'), rodape, cedo, tira, cauda, fechada = false, posta = false, pressa = 0, toques, dedo, onde = 0, quando = 0, impulso = 0, largou = 0, calma;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(rodape, 'assinatura-rd-rodape'); diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return;
  cedo = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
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
  // entra na página e sai dela (display), e não só da vista: o Safari só torna a ler quando uma peça fixa entra ou sai
  function por(c) { tira.style.backgroundColor = c; tira.style.display = c ? 'block' : 'none'; }
  function ver() {
    // a faixa tem de fechar a página, de lado a lado. No Safari a tira entra já com 48 px de rodapé: com menos, via-se por baixo dos cantos redondos
    var f = faixa.getBoundingClientRect(), chao = rodape.getBoundingClientRect().top, c,
      fecha = f.bottom + scrollY >= html.scrollHeight - 1 && f.width >= html.clientWidth - 1,
      quer = fecha && (posta && pressa > 0 || (cedo ? chao - pressa * 120 : f.top) <= innerHeight - (cedo ? 48 : 12) + .5); // depois de entrar, fica enquanto a página descer: há notícias mal medidas, e a cor piscava
    if (fecha === fechada && quer === posta) return;
    c = fecha ? cor() : '';
    cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    if (quer !== posta) {
      html.classList.toggle('assinatura-rd-rodape', quer || chao < innerHeight); // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      por(quer ? c : '');
    }
    fechada = fecha; posta = quer;
  }
  function peca(nome) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); return faixa.appendChild(e); }
  tira = peca('tira'); cauda = peca('cauda'); por(''); cauda.style.display = 'none';
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Enquanto encolhe a barra dele, o Safari só diz por onde vai a página de 100 em 100 ms. Num rodapé curto, com um impulso forte, a primeira notícia já
  // vinha do ressalto, tarde demais para ele ler. Por isso conta-se com a pressa do dedo, em px por ms: se o rodapé lá chega antes da notícia seguinte,
  // a cor entra já. Se afinal a página parar antes, sai. Logo depois de levantar o dedo vale a pressa dele: as primeiras notícias ainda vêm atrasadas
  function corre(v) { pressa = Math.max(0, Math.min(v, 12)); ver(); clearTimeout(calma); calma = setTimeout(function () { pressa = 0; if (!toques) dedo = false; ver(); }, 200); }
  addEventListener('scroll', function () {
    var t = performance.now(), v = (scrollY - onde) / Math.max(16, Math.min(t - quando, 100));
    onde = scrollY; quando = t;
    if (dedo && v) corre(t - largou < 200 ? Math.max(v, impulso) : v); else ver();
  }, { passive: true });
  if (cedo) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var a;
      if (i < 1) { toques = []; dedo = true; impulso = 0; }
      if (i < 2) { toques = (toques || []).concat([[e.timeStamp, e.touches[0].screenY]]).slice(-4); return; }
      a = toques; toques = null; largou = performance.now();
      if (i < 3 && a && a[1]) impulso = (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]);
      dedo = impulso > .3; // um toque num link não é impulso: o salto que se segue é da própria página
      if (dedo) corre(impulso);
    }, { passive: true });
  });
  // acabou de sair o que estava fixo por cima (a barra de compra, o aviso dos cookies): a tira torna a entrar, para o Safari a ler
  addEventListener('transitionend', function (e) {
    if (posta && e.target.nodeType === 1 && getComputedStyle(e.target).position === 'fixed') { por(''); tira.getBoundingClientRect(); por(cor()); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
