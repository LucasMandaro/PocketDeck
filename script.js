const status = document.getElementById('status');
let pin = localStorage.getItem('pin') || '';

async function api(url, method = 'GET', corpo) {
    const r = await fetch(url, {
        method,
        headers: { 'x-pin': pin, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined
    });
    const dados = await r.json();
    if (r.status === 401) { localStorage.removeItem('pin'); pin = ''; }
    if (!r.ok) throw new Error(dados.erro);
    return dados;
}

const arco = 'M10 50 A40 40 0 0 1 90 50';
document.getElementById('medidores').innerHTML = ['CPU', 'GPU', 'RAM'].map(n => `
  <svg viewBox="0 0 100 68">
    <path d="${arco}"/>
    <path class="uso" id="arco${n}" d="${arco}" pathLength="100" stroke-dasharray="0 100"/>
    <text id="valor${n}" x="50" y="48">--</text>
    <text x="50" y="66">${n}</text>
  </svg>`).join('');

function medidor(nome, v) {
    document.getElementById('arco' + nome).setAttribute('stroke-dasharray', `${v ?? 0} 100`);
    document.getElementById('valor' + nome).textContent = v == null ? '--' : v + '%';
}

async function carregar() {
    if (!pin) pin = prompt('PIN mostrado no PC:') || '';
    try {
        const lista = await api('/botoes');
        localStorage.setItem('pin', pin);
        const grade = document.getElementById('grade');
        const ordem = JSON.parse(localStorage.getItem('ordem') || '[]');
        const posicao = id => ordem.includes(id) ? ordem.indexOf(id) : 999;
        lista.sort((a, b) => posicao(a.id) - posicao(b.id));

        let movendo = null, segurou = false, timer;

        for (const nome of new Set(lista.map(b => b.pasta).filter(Boolean)))
            lista.unshift({ id: 'voltar-' + nome, nome: 'Voltar', icone: '⬅️', pasta: nome, abrePasta: '' });

        for (const b of lista) {
            const el = document.createElement('button');
            el.dataset.id = b.id;
            el.botao = b;
            const icone = document.createElement('span');
            icone.textContent = b.icone;
            el.append(icone, b.nome);

            const pintar = () => {
                const ativo = b.nomeAtivo && localStorage.getItem('ativo-' + b.id) === '1';
                icone.textContent = ativo ? b.iconeAtivo : b.icone;
                el.lastChild.textContent = ativo ? b.nomeAtivo : b.nome;
            };
            pintar();

            el.onpointerdown = () => {
                segurou = false;
                timer = setTimeout(() => {
                    segurou = true;
                    movendo?.classList.remove('movendo');
                    movendo = el;
                    el.classList.add('movendo');
                    vibrar(80);
                }, 500);
            };
            el.onpointerup = el.onpointercancel = el.onpointerleave = () => clearTimeout(timer);
            el.oncontextmenu = e => e.preventDefault();

            el.onclick = async () => {
                if (segurou) { segurou = false; return; }
                if (movendo) {
                    if (movendo !== el) {
                        const itens = [...grade.children];
                        if (itens.indexOf(movendo) < itens.indexOf(el)) el.after(movendo);
                        else el.before(movendo);
                        localStorage.setItem('ordem',
                            JSON.stringify([...grade.children].map(x => x.dataset.id)));
                    }
                    movendo.classList.remove('movendo');
                    movendo = null;
                    return;
                }
                if (el.botao.modoStream) return abrirStream();
                if (el.botao.abrePasta !== undefined) {
                    pasta = el.botao.abrePasta;
                    pagina = 0;
                    return mostrar();
                }
                vibrar(30);
                try {
                    await api('/acao/' + b.id, 'POST');
                    status.textContent = '';
                    if (b.nomeAtivo) {
                        const chave = 'ativo-' + b.id;
                        localStorage.setItem(chave, localStorage.getItem(chave) === '1' ? '0' : '1');
                        pintar();
                    }
                } catch (e) { status.textContent = e.message; }
            };
            grade.append(el);
        }
        let pagina = 0, inicioX = 0;
        const porPagina = () => matchMedia('(orientation: landscape)').matches ? 8 : 9;

        let pasta = '';
        const naPasta = () => [...grade.children].filter(el => (el.botao.pasta || '') === pasta);

        function mostrar() {
            const visiveis = naPasta();
            const n = porPagina(), total = Math.ceil(visiveis.length / n) || 1;
            pagina = (pagina + total) % total;
            [...grade.children].forEach(el => el.hidden = true);
            visiveis.forEach((el, i) => el.hidden = Math.floor(i / n) !== pagina);
        }
        function virar(direcao) {
            if (naPasta().length <= porPagina()) return;
            pagina += direcao;
            mostrar();
            grade.animate([{ opacity: 0, transform: `translateX(${30 * direcao}px)` }, { opacity: 1, transform: 'none' }], 100);
        }

        grade.addEventListener('touchstart', e => inicioX = e.touches[0].clientX);
        grade.addEventListener('touchmove', e => {
            if (Math.abs(e.touches[0].clientX - inicioX) > 15) clearTimeout(timer);
        });
        grade.addEventListener('touchend', e => {
            const dx = e.changedTouches[0].clientX - inicioX;
            if (Math.abs(dx) > 50) virar(dx < 0 ? 1 : -1);
        });
        grade.addEventListener('click', mostrar);
        let inicioY = 0, deslizou = false;

        grade.addEventListener('touchstart', e => {
            inicioX = e.touches[0].clientX;
            inicioY = e.touches[0].clientY;
            deslizou = false;
        }, { passive: true });

        grade.addEventListener('touchmove', e => {
            const dx = e.touches[0].clientX - inicioX;
            const dy = e.touches[0].clientY - inicioY;
            if (Math.hypot(dx, dy) > 10) {
                deslizou = true;
                clearTimeout(timer);
            }
        }, { passive: true });

        grade.addEventListener('click', e => {
            if (deslizou) {
                e.stopPropagation();
                e.preventDefault();
                deslizou = false;
            }
        }, true);
        addEventListener('resize', mostrar);
        mostrar();
    } catch (e) {
        pin = '';
        status.textContent = e.message + '. Recarregue a página.';
    }
}

document.getElementById('cheia').onclick = () => document.documentElement.requestFullscreen();
carregar();

const iconeBateria = c => c.carregando ? '⚡' : c.nivel <= 15 ? '⚠️' : '🔋';
const textoCelular = c => `${iconeBateria(c)} ${c.nivel}% · ${Math.round(c.temp)}°C`;

async function monitorar() {
    const el = document.getElementById('monitor');
    if (localStorage.getItem('pin')) {
        try {
            const { cpu, gpu, ram, volume, app, icone, celular, musica } = await api('/status');
            atualizarMusica(musica);
            medidor('CPU', cpu);
            medidor('GPU', gpu);
            medidor('RAM', ram);
            document.getElementById('dApp').textContent = app;
            const img = document.getElementById('dIcone');
            img.hidden = !icone;
            if (icone) img.src = 'data:image/png;base64,' + icone;
            if (volume != null && Date.now() - mexeuEm > 3000) {
                barra.value = volume;
                pintarVolume();
            }
            const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            el.textContent = `CPU ${cpu}% · GPU ${gpu}% · RAM ${ram}% · ${hora}`;
            const bat = document.getElementById('bateria');
            bat.hidden = !celular;
            if (celular) {
                bat.textContent = textoCelular(celular);
                bat.style.borderColor = !celular.carregando && celular.nivel <= 15 ? '#ff5c5c' : '';
            }
        } catch { el.textContent = 'PC desconectado'; }
    }
    setTimeout(monitorar, document.getElementById('descanso').hidden ? 2000 : 1000);
}
monitorar();

const barra = document.getElementById('volume');
let mexeuEm = 0, envio;
barra.oninput = () => {
    pintarVolume();
    mexeuEm = Date.now();
    clearTimeout(envio);
    envio = setTimeout(() =>
        api('/volume/' + barra.value, 'POST').catch(e => status.textContent = e.message), 80);
};

function pintarVolume() {
    barra.style.setProperty('--v', barra.value + '%');
    document.getElementById('nivel').textContent = barra.value + '%';
}

const descanso = document.getElementById('descanso');
let ultimoToque = Date.now();

const slides = ['normal', 'prazos', 'musica'];
let prazos = [];
let idSlide = 'normal', trocaEm = Date.now(), musicaAtual = null;
let capaVista = null, posBase = 0, posEm = 0, durMusica = 0;
const formatar = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const disponiveis = () => slides.filter(s =>
    s === 'normal' ||
    (s === 'prazos' && cfg.descanso.prazos && prazos.length) ||
    (s === 'musica' && cfg.descanso.musica && (musicaAtual?.tocando || idSlide === 'musica')));

function irPara(nome, manual) {
    idSlide = nome;
    trocaEm = Date.now();
    if (manual) ultimoToque = Date.now();
    descanso.classList.toggle('manual', !!manual);
    document.getElementById('pPop').hidden = true;
    pintarSlides();
}

function pintarSlides() {
    document.getElementById('slideNormal').classList.toggle('ativo', idSlide === 'normal');
    document.getElementById('slidePrazos').classList.toggle('ativo', idSlide === 'prazos');
    document.getElementById('slideMusica').classList.toggle('ativo', idSlide === 'musica');
}

function virarSlide(direcao) {
    const lista = disponiveis();
    if (lista.length < 2) return;
    const n = (lista.indexOf(idSlide) + direcao + lista.length) % lista.length;
    irPara(lista[n], true);
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const quando = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `${n} dias`;
const formatarData = t => {
    const [a, m, d] = String(t || '').split('-');
    return a && m && d ? `${d}/${m}/${a}` : '';
};
let chavePrazos = '';

async function carregarPrazos() {
    if (!localStorage.getItem('pin')) return;
    try {
        const lista = await api('/prazos');
        const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
        prazos = lista.map(p => {
            const [a, m, d] = String(p.data).split('-').map(Number);
            return {
                materia: p.materia || '', titulo: p.titulo || '', data: p.data,
                adicionado: p.adicionado || '', descricao: p.descricao || '',
                dias: Math.round((new Date(a, m - 1, d) - hoje) / 86400000)
            };
        }).filter(p => p.dias >= 0).sort((x, y) => x.dias - y.dias);
    } catch { return; }
    const chave = JSON.stringify(prazos);
    if (chave === chavePrazos) return;
    chavePrazos = chave;
    const ul = document.getElementById('pLista');
    const topo = ul.scrollTop;
    ul.innerHTML = prazos.map((p, i) =>
        `<li data-i="${i}" class="${p.dias <= 2 ? 'urgente' : p.dias <= 7 ? 'atencao' : ''}"><span>${esc(p.materia)} · ${esc(p.titulo)}</span><b>${quando(p.dias)}</b></li>`).join('');
    ul.scrollTop = topo;
}

document.getElementById('pLista').onclick = e => {
    const li = e.target.closest('li');
    const p = li && prazos[li.dataset.i];
    if (!p) return;
    document.getElementById('pdMateria').textContent = p.materia;
    document.getElementById('pdTitulo').textContent = p.titulo;
    document.getElementById('pdData').textContent =
        `Data limite: ${formatarData(p.data)} (${p.dias > 1 ? 'em ' : ''}${quando(p.dias)})`;
    document.getElementById('pdAdd').textContent =
        p.adicionado ? `Adicionado em: ${formatarData(p.adicionado)}` : '';
    document.getElementById('pdDesc').textContent = p.descricao;
    document.getElementById('pPop').hidden = false;
};
document.getElementById('pPop').onclick = () => { document.getElementById('pPop').hidden = true; };

carregarPrazos();
setInterval(carregarPrazos, 60000);

async function atualizarMusica(m) {
    musicaAtual = m;
    if (!m) {
        document.getElementById('mTitulo').textContent = 'Nada tocando';
        document.getElementById('mArtista').textContent = '';
        document.getElementById('mTempo').textContent = '';
        document.getElementById('mProgresso').style.width = '0%';
        document.getElementById('mCapa').hidden = true;
        document.getElementById('mSemCapa').hidden = false;
        capaVista = null;
        return;
    }
    document.getElementById('mTitulo').textContent = m.titulo || '';
    document.getElementById('mArtista').textContent = m.artista || '';
    posBase = m.pos; posEm = Date.now(); durMusica = m.dur;
    const chave = m.capa + ':' + m.temCapa;
    if (chave === capaVista) return;
    capaVista = chave;
    const img = document.getElementById('mCapa');
    const semCapa = () => { img.hidden = true; document.getElementById('mSemCapa').hidden = false; };
    if (!m.temCapa) return semCapa();
    try {
        const r = await fetch('/capa?v=' + m.capa, { headers: { 'x-pin': pin } });
        if (!r.ok) return semCapa();
        const antiga = img.src;
        img.src = URL.createObjectURL(await r.blob());
        if (antiga) URL.revokeObjectURL(antiga);
        img.hidden = false;
        document.getElementById('mSemCapa').hidden = true;
    } catch { semCapa(); }
}

function atualizarTela() {
    document.getElementById('dHora').textContent =
        new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    if (descanso.hidden && document.getElementById('stream').hidden && document.getElementById('cfg').hidden &&
        cfg.descanso.esperaMin > 0 && Date.now() - ultimoToque >= cfg.descanso.esperaMin * 60000) {
        descanso.hidden = false;
        irPara('normal', false);
    }

    const semToque = Date.now() - ultimoToque >= PAUSA_MANUAL;
    if (semToque) {
        const auto = slides.filter(s => s === 'normal' || (s === 'prazos' && cfg.descanso.prazos && prazos.length) || (s === 'musica' && cfg.descanso.musica && musicaAtual?.tocando));
        if (!auto.includes(idSlide)) irPara('normal', false);
        else if (auto.length > 1 && Date.now() - trocaEm >= DURACAO)
            irPara(auto[(auto.indexOf(idSlide) + 1) % auto.length], false);
    }
    pintarSlides();

    if (musicaAtual) {
        const decorrido = musicaAtual.tocando ? (Date.now() - posEm) / 1000 : 0;
        const pos = Math.min(posBase + decorrido, durMusica || Infinity);
        document.getElementById('mTempo').textContent = `${formatar(pos)} / ${formatar(durMusica)}`;
        document.getElementById('mProgresso').style.width = (durMusica ? 100 * pos / durMusica : 0) + '%';
    }
}
setInterval(atualizarTela, 1000);

let inicio = null;
descanso.addEventListener('touchstart', e => {
    const t = e.touches[0];
    const lista = e.target.closest('#pLista');
    inicio = {
        x: t.clientX, y: t.clientY,
        rolavel: !!lista && lista.scrollHeight > lista.clientHeight,
        noTopo: !!lista && lista.scrollTop === 0
    };
}, { passive: true });
descanso.addEventListener('touchmove', e => { if (!inicio?.rolavel) e.preventDefault(); }, { passive: false });
descanso.addEventListener('touchend', e => {
    if (!inicio) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - inicio.x, dy = t.clientY - inicio.y;
    const { rolavel, noTopo } = inicio;
    inicio = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) virarSlide(dx < 0 ? 1 : -1);
    else if (Math.abs(dy) > 50 && Math.abs(dy) > 1.5 * Math.abs(dx)) {
        if (rolavel && !(dy > 0 && noTopo)) return;
        if (dy > 0) {
            if (idSlide === 'prazos') irPara('normal', true);
            else if (cfg.descanso.musica) irPara('musica', true);
        } else if (idSlide === 'musica') irPara('normal', true);
        else if (prazos.length && cfg.descanso.prazos) irPara('prazos', true);
    }
});
descanso.addEventListener('touchcancel', () => { inicio = null; });

document.getElementById('fechar').onclick = () => {
    descanso.hidden = true;
    ultimoToque = Date.now();
    document.body.classList.add('trava');
    setTimeout(() => document.body.classList.remove('trava'), 600);
};

document.querySelectorAll('#mBotoes button').forEach(b =>
    b.onclick = () => {
        if (b.dataset.m === 'play' && musicaAtual) {
            const agora = Date.now();
            if (musicaAtual.tocando) posBase += (agora - posEm) / 1000;
            posEm = agora;
            musicaAtual.tocando = !musicaAtual.tocando;
        }
        api('/midia/' + b.dataset.m, 'POST').catch(() => { });
    });

const stream = document.getElementById('stream');
let timerStream = null, chaveCenas = '', chaveEntradas = '', chaveMutar = '';
const iconeMudo = m => m ? '🔇' : '🔊';

function abrirStream() {
    stream.hidden = false;
    atualizarStream();
    clearInterval(timerStream);
    timerStream = setInterval(atualizarStream, 1000);
}

function fecharStream() {
    stream.hidden = true;
    clearInterval(timerStream);
}
document.getElementById('sVoltar').onclick = fecharStream;

const chamarStream = (acao, nome, extra = '') =>
    api(`/stream/${acao}?nome=${encodeURIComponent(nome)}${extra}`, 'POST').catch(() => { });

async function atualizarStream() {
    let s = null;
    try { s = await api('/stream'); } catch { }
    const aviso = document.getElementById('sAviso');
    aviso.hidden = !!s?.conectado;
    aviso.textContent = s ? (s.erro || 'OBS desconectado') : 'PC desconectado';
    stream.classList.toggle('off', !s?.conectado);
    if (s?.conectado) pintarStream(s);
    atualizarChat();
}

function botoesDe(caixa, nomes, aoClicar) {
    caixa.replaceChildren(...nomes.map(n => {
        const b = document.createElement('button');
        b.dataset.nome = n;
        b.textContent = n;
        b.onclick = () => aoClicar(n);
        return b;
    }));
}

function criarColuna(nome) {
    const col = document.createElement('div');
    col.className = 'sCol';
    col.dataset.nome = nome;
    const mudo = document.createElement('button');
    mudo.onclick = () => chamarStream('mudo', nome);
    const r = document.createElement('input');
    r.type = 'range'; r.min = 0; r.max = 100;
    r.oninput = () => {
        r.mexeuEm = Date.now();
        clearTimeout(r.envio);
        r.envio = setTimeout(() => chamarStream('volume', nome, '&pct=' + r.value), 80);
    };
    const rotulo = document.createElement('span');
    rotulo.textContent = nome;
    col.append(mudo, r, rotulo);
    return col;
}

function pintarStream(s) {
    const cenas = document.getElementById('sCenas');
    if (s.cenas.join('|') !== chaveCenas) {
        chaveCenas = s.cenas.join('|');
        botoesDe(cenas, s.cenas, n => chamarStream('cena', n));
    }
    for (const b of cenas.children) b.classList.toggle('atual', b.dataset.nome === s.cenaAtual);

    const mutar = document.getElementById('sMutar');
    if (s.mutar.join('|') !== chaveMutar) {
        chaveMutar = s.mutar.join('|');
        botoesDe(mutar, s.mutar, n => chamarStream('mudo', n));
    }
    for (const b of mutar.children) {
        const mudo = s.mudos[b.dataset.nome];
        b.textContent = `${mudo === undefined ? '❔' : iconeMudo(mudo)} ${b.dataset.nome}`;
        b.classList.toggle('mudo', !!mudo);
    }

    const volumes = document.getElementById('sVolumes');
    if (s.entradas.map(e => e.nome).join('|') !== chaveEntradas) {
        chaveEntradas = s.entradas.map(e => e.nome).join('|');
        volumes.replaceChildren(...s.entradas.map(e => criarColuna(e.nome)));
    }
    for (const col of volumes.children) {
        const e = s.entradas.find(x => x.nome === col.dataset.nome);
        if (!e) continue;
        col.querySelector('button').textContent = iconeMudo(e.mudo);
        col.classList.toggle('mudo', e.mudo);
        const r = col.querySelector('input');
        if (Date.now() - (r.mexeuEm || 0) > 2000) r.value = e.volume;
    }
}

let ultimoChat = 0, chatCarregado = false;
const filaBanner = [];
let bannerAtivo = false;
function mostrarBanner(texto) {
    filaBanner.push(texto);
    if (filaBanner.length > 3) filaBanner.shift();
    if (bannerAtivo) return;
    bannerAtivo = true;
    const b = document.getElementById('sBanner');
    const proximo = () => {
        const t = filaBanner.shift();
        b.hidden = !t;
        if (!t) { bannerAtivo = false; return; }
        b.textContent = t;
        setTimeout(proximo, cfg.stream.bannerSeg * 1000);
    };
    proximo();
}
const corLegivel = c => {
    const n = parseInt(String(c).slice(1), 16);
    if (!/^#[0-9a-f]{6}$/i.test(c)) return '#c99cff';
    return .299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255) > 90 ? c : '#c99cff';
};

function criarMsg(m) {
    const el = document.createElement('div');
    el.className = 'cMsg' + (m.alerta ? ' alerta' : '');
    const icone = document.createElement('span');
    icone.className = 'cIcone';
    icone.textContent = m.alerta ? m.icone : '🟣';
    el.append(icone);
    if (m.alerta) { el.append(m.texto); return el; }
    const nome = document.createElement('b');
    nome.textContent = m.nome;
    nome.style.color = corLegivel(m.cor);
    el.append(nome, ' ', m.texto);
    return el;
}

async function atualizarChat() {
    let c;
    try { c = await api('/chat?desde=' + ultimoChat); } catch { return; }
    const aviso = document.getElementById('cAviso');
    const textoAviso = !c.ativo ? 'Defina twitch.canal no stream.json para ver o chat.'
        : !c.conectado ? 'Conectando ao chat...'
            : c.autorizar ? `Autorize os alertas: abra ${c.autorizar.uri} no PC e digite ${c.autorizar.codigo}` : '';
    aviso.hidden = !textoAviso;
    aviso.textContent = textoAviso;
    const esp = document.getElementById('sEsp');
    esp.hidden = !c.twitchApi || !cfg.stream.contador;
    esp.textContent = '👁 ' + (c.espectadores ?? '--');
    if (c.ultimo < ultimoChat) { ultimoChat = 0; return; }
    const caixa = document.getElementById('cMsgs');
    const perto = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 40;
    for (const m of c.msgs) {
        caixa.append(criarMsg(m));
        if (m.alerta && chatCarregado) mostrarBanner(`${m.icone} ${m.texto}`);
        ultimoChat = m.id;
    }
    chatCarregado = true;
    while (caixa.children.length > 60) caixa.firstChild.remove();
    if (perto) caixa.scrollTop = caixa.scrollHeight;
}

let ultimoClique = 0;
document.addEventListener('click', e => {
    if (Date.now() - ultimoClique < cfg.toque.atrasoMS) { e.stopPropagation(); e.preventDefault(); return; }
    ultimoClique = Date.now();
}, true);

let cfg = {
    soundboard: { volume: 100 },
    alertas: {
        intervaloMensagem: 2, mensagem: { on: true, vol: 70 }, follow: { on: true, vol: 100 },
        sub: { on: true, vol: 100 }, raid: { on: true, vol: 100 }, bits: { on: true, vol: 100 }
    },
    stream: { bannerSeg: 5, fonteChat: 14, contador: true },
    descanso: { esperaMin: 2, trocaSeg: 15, pausaSeg: 30, prazos: true, musica: true },
    toque: { atrasoMs: 600, vibrar: true },
    existe: {}
};
const vibrar = ms => { if (cfg.toque.vibrar) navigator.vibrate?.(ms); };
const pegar = (o, caminho) => caminho.split('.').reduce((a, k) => a?.[k], o);
const definir = (o, caminho, v) => {
    const ks = caminho.split('.'), ultimo = ks.pop();
    ks.reduce((a, k) => a[k], o)[ultimo] = v;
};

function aplicarCfg() {
    document.getElementById('sChat').style.fontSize = cfg.stream.fonteChat + 'px';
}

async function carregarCfg() {
    try { cfg = await api('/config'); aplicarCfg(); } catch { }
}

let envioCfg = null;
function salvarCfg(caminho, valor) {
    definir(cfg, caminho, valor);
    aplicarCfg();
    clearTimeout(envioCfg);
    envioCfg = setTimeout(() => {
        const { existe, ...dados } = cfg;
        api('/config', 'POST', dados).catch(() => { });
    }, 300);
}

const segundos = v => v + ' s';
const CFG_ABAS = [
    {
        nome: 'Soundboard', itens: [
            { t: 'vol', c: 'soundboard.volume', r: 'Volume dos sons', teste: 'soundboard' }
        ]
    },
    {
        nome: 'Modo stream', itens: [
            { t: 'sec', r: 'Volume dos avisos' },
            { t: 'aviso', c: 'alertas.mensagem', r: 'Mensagem', teste: 'mensagem' },
            { t: 'aviso', c: 'alertas.follow', r: 'Follow', teste: 'follow' },
            { t: 'aviso', c: 'alertas.sub', r: 'Inscrição', teste: 'sub' },
            { t: 'aviso', c: 'alertas.raid', r: 'Raid', teste: 'raid' },
            { t: 'aviso', c: 'alertas.bits', r: 'Bits', teste: 'bits' },
            { t: 'sec', r: 'Geral' },
            { t: 'num', c: 'alertas.intervaloMensagem', r: 'Intervalo entre sons de mensagem', min: 0, max: 30, passo: 1, fmt: segundos },
            { t: 'num', c: 'stream.bannerSeg', r: 'Duração da faixa de alerta', min: 2, max: 15, passo: 1, fmt: segundos },
            { t: 'num', c: 'stream.fonteChat', r: 'Tamanho da letra do chat', min: 10, max: 28, passo: 1, fmt: v => v + ' px' },
            { t: 'sw', c: 'stream.contador', r: 'Mostrar espectadores' }
        ]
    },
    {
        nome: 'Tela de descanso', itens: [
            { t: 'num', c: 'descanso.esperaMin', r: 'Abrir após ficar parado', min: 0, max: 30, passo: 1, fmt: v => v ? v + ' min' : 'nunca' },
            { t: 'num', c: 'descanso.trocaSeg', r: 'Trocar de slide a cada', min: 5, max: 60, passo: 5, fmt: segundos },
            { t: 'num', c: 'descanso.pausaSeg', r: 'Voltar a trocar após o toque', min: 10, max: 120, passo: 5, fmt: segundos },
            { t: 'sw', c: 'descanso.prazos', r: 'Mostrar prazos' },
            { t: 'sw', c: 'descanso.musica', r: 'Mostrar música' }
        ]
    },
    {
        nome: 'Toque', itens: [
            { t: 'num', c: 'toque.atrasoMs', r: 'Atraso entre toques', min: 0, max: 1500, passo: 50, fmt: v => v ? v + ' ms' : 'desligado' },
            { t: 'sw', c: 'toque.vibrar', r: 'Vibrar ao tocar' }
        ]
    }
];

const criarEl = (tag, classe, texto) => {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto != null) el.textContent = texto;
    return el;
};

function criarRange(caminho, min, max, passo, fmt) {
    const r = criarEl('input');
    r.type = 'range';
    r.min = min; r.max = max; r.step = passo;
    r.value = pegar(cfg, caminho);
    const valor = criarEl('b');
    const mostrar = () => valor.textContent = fmt(Number(r.value));
    mostrar();
    r.oninput = () => { mostrar(); definir(cfg, caminho, Number(r.value)); };
    r.onchange = () => salvarCfg(caminho, Number(r.value));
    return [r, valor];
}

function criarSwitch(caminho) {
    const c = criarEl('input');
    c.type = 'checkbox';
    c.checked = !!pegar(cfg, caminho);
    c.onchange = () => salvarCfg(caminho, c.checked);
    return c;
}

function criarTeste(tipo, caminhoVolume) {
    const b = criarEl('button', '', '▶');
    b.setAttribute('aria-label', 'Testar');
    b.disabled = !cfg.existe[tipo];
    b.onclick = () => api(`/config/teste?tipo=${tipo}&vol=${pegar(cfg, caminhoVolume)}`, 'POST').catch(() => { });
    return b;
}

function criarLinha(it) {
    if (it.t === 'sec') return criarEl('div', 'cfgSec', it.r);
    const linha = criarEl('div', 'cfgLinha');
    if (it.t === 'vol') {
        const [r, v] = criarRange(it.c, 0, 100, 1, x => x + '%');
        linha.append(criarEl('span', 'cfgRot', it.r), r, v, criarTeste(it.teste, it.c));
    } else if (it.t === 'aviso') {
        const sem = !cfg.existe[it.teste];
        const [r, v] = criarRange(it.c + '.vol', 0, 100, 1, x => x + '%');
        linha.classList.toggle('sem', sem);
        linha.append(criarSwitch(it.c + '.on'), criarEl('span', 'cfgRot', it.r + (sem ? ' (sem arquivo)' : '')),
            r, v, criarTeste(it.teste, it.c + '.vol'));
    } else if (it.t === 'num') {
        const [r, v] = criarRange(it.c, it.min, it.max, it.passo, it.fmt);
        linha.append(criarEl('span', 'cfgRot', it.r), r, v);
    } else if (it.t === 'sw') {
        linha.classList.add('sw');
        linha.append(criarEl('span', 'cfgRot', it.r), criarSwitch(it.c));
    }
    return linha;
}

let abaCfg = 0;
function mostrarAba(i) {
    abaCfg = (i + CFG_ABAS.length) % CFG_ABAS.length;
    const aba = CFG_ABAS[abaCfg];
    document.getElementById('cfgTitulo').textContent = aba.nome;
    document.getElementById('cfgPos').textContent = `${abaCfg + 1}/${CFG_ABAS.length}`;
    const corpo = document.getElementById('cfgCorpo');
    corpo.replaceChildren(...aba.itens.map(criarLinha));
    corpo.scrollTop = 0;
}

async function abrirCfg() {
    await carregarCfg();
    mostrarAba(abaCfg);
    document.getElementById('cfg').hidden = false;
}
const fecharCfg = () => { document.getElementById('cfg').hidden = true; };
document.getElementById('cfgBtn').onclick = abrirCfg;
document.getElementById('cfgFechar').onclick = fecharCfg;
document.getElementById('cfg').onclick = e => { if (e.target.id === 'cfg') fecharCfg(); };

let inicioCfg = null;
const cartaoCfg = document.getElementById('cfgCard');
cartaoCfg.addEventListener('touchstart', e => {
    const t = e.touches[0];
    inicioCfg = e.target.closest('input[type=range]') ? null : { x: t.clientX, y: t.clientY };
}, { passive: true });
cartaoCfg.addEventListener('touchend', e => {
    if (!inicioCfg) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - inicioCfg.x, dy = t.clientY - inicioCfg.y;
    inicioCfg = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) mostrarAba(abaCfg + (dx < 0 ? 1 : -1));
});
cartaoCfg.addEventListener('touchcancel', () => { inicioCfg = null; });

carregarCfg();

addEventListener('pointerdown', () => ultimoToque = Date.now());
addEventListener('pointermove', () => ultimoToque = Date.now());