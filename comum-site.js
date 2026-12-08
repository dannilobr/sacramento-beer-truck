/* Ajustes comuns a todas as páginas do choppbh.com.br:
   1) menu do celular rolável (dá para ver todos os itens em telas baixas)
   2) link "Início" no topo do menu do celular (fora das páginas iniciais)
   3) botão "voltar ao topo" que aparece ao rolar a página */
(function () {
  var lang = (document.documentElement.lang || 'pt').slice(0, 2).toLowerCase();
  var txt = {
    pt: { home: 'Início', homeUrl: '/', top: 'Voltar ao topo' },
    en: { home: 'Home', homeUrl: '/en/', top: 'Back to top' },
    es: { home: 'Inicio', homeUrl: '/es/', top: 'Volver arriba' }
  }[lang] || { home: 'Início', homeUrl: '/', top: 'Voltar ao topo' };

  var css = document.createElement('style');
  css.textContent =
    '.mobile-nav{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;height:100%;height:100dvh;padding-bottom:calc(24px + env(safe-area-inset-bottom))}' +
    '.mobile-nav>*{flex-shrink:0}' +
    'body.menu-aberto{overflow:hidden}' +
    '.topo-btn{position:fixed;right:36px;z-index:9998;width:48px;height:48px;border-radius:50%;border:1px solid rgba(212,160,23,.6);background:rgba(20,20,20,.92);color:#D4A017;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.45);opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .25s,transform .25s,visibility .25s}' +
    '.topo-btn.ver{opacity:1;visibility:visible;transform:none}' +
    '.topo-btn:hover{background:#D4A017;color:#0A0A0A}' +
    '.topo-btn svg{width:22px;height:22px}' +
    '@media(max-width:600px){.topo-btn{right:28px;width:44px;height:44px}}';
  document.head.appendChild(css);

  function pronto(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }

  pronto(function () {
    // 1) trava a rolagem do fundo enquanto o menu está aberto
    var nav = document.getElementById('mobileNav');
    if (nav && window.MutationObserver) {
      new MutationObserver(function () {
        document.body.classList.toggle('menu-aberto', nav.classList.contains('active'));
      }).observe(nav, { attributes: true, attributeFilter: ['class'] });
    }

    // 2) "Início" no topo do menu, exceto nas páginas iniciais
    var path = location.pathname.replace(/index\.html$/, '');
    var ehInicio = path === '/' || path === '/en/' || path === '/es/';
    if (nav && !ehInicio && !nav.querySelector('a.menu-inicio')) {
      var a = document.createElement('a');
      a.href = txt.homeUrl;
      a.className = 'menu-inicio';
      a.textContent = txt.home;
      var fechar = nav.querySelector('.mobile-nav-close');
      if (fechar && fechar.nextSibling) nav.insertBefore(a, fechar.nextSibling); else nav.appendChild(a);
    }

    // 3) botão voltar ao topo, acima dos botões flutuantes da direita
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'topo-btn';
    b.setAttribute('aria-label', txt.top);
    b.title = txt.top;
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(b);

    function posicionar() {
      var g = document.querySelector('.google-float');
      var visivel = g && getComputedStyle(g).display !== 'none';
      b.style.bottom = (visivel ? 176 : 112) + 'px';
    }
    posicionar();
    window.addEventListener('resize', posicionar);

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        b.classList.toggle('ver', window.scrollY > 600);
        ticking = false;
      });
    }, { passive: true });
  });
})();
