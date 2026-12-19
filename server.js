const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const PORTA = 3000;
const arq = n => path.join(__dirname, n);

if (!fs.existsSync(arq('pin.txt')))
  fs.writeFileSync(arq('pin.txt'), String(crypto.randomInt(100000, 1000000)));
const PIN = fs.readFileSync(arq('pin.txt'), 'utf8').trim();
const lerJson = n => fs.existsSync(arq(n)) ? JSON.parse(fs.readFileSync(arq(n), 'utf8')) : [];
const botoes = () => [...lerJson('botoes.json'), ...lerJson('botoes.local.json')];


function ajudante(script, aoResponder, exe = 'powershell') {
  let p;
  const iniciar = () => {
    p = spawn(exe, ['-NoProfile', '-EncodedCommand',
      Buffer.from("$ProgressPreference='SilentlyContinue'\n" + script, 'utf16le').toString('base64')],
      { windowsHide: true });
    p.stdout.on('data', d => aoResponder(String(d).trim().split(/\s+/).pop()));
    p.stderr.on('data', d => console.error(String(d)));
    p.stdin.on('error', () => { });
    p.on('error', e => console.error(e.message));
    p.on('exit', () => setTimeout(iniciar, 2000));
  };
  iniciar();
  return linha => p.stdin.write(linha + '\n');
}

let volume = null, gpu = null;

const controle = ajudante(`
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IVol { void a(); void b(); void c(); void d(); void Set(float v, Guid g); void e(); void Get(out float v); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDev { void Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IEnum { void a(); void GetDefault(int fluxo, int papel, out IDev d); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerador {}
public static class Pc {
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);
  static IVol Vol() {
    IDev d; ((IEnum)new Enumerador()).GetDefault(0, 1, out d);
    Guid id = typeof(IVol).GUID; object o; d.Activate(ref id, 23, IntPtr.Zero, out o);
    return (IVol)o;
  }
  public static void Set(int v) { Vol().Set(v / 100f, Guid.Empty); }
  public static int Get() { float v; Vol().Get(out v); return (int)Math.Round(v * 100); }
}
'@
$shell = New-Object -ComObject WScript.Shell
function tecla($k, $f) { [Pc]::keybd_event($k, [Pc]::MapVirtualKey($k, 0), $f, [UIntPtr]::Zero) }
while ($null -ne ($linha = [Console]::In.ReadLine())) {
  try {
    $tipo, $valor = $linha -split ' ', 2
    if ($tipo -eq 'V') { [Pc]::Set([int]$valor) }
    elseif ($tipo -eq 'S') { $shell.SendKeys($valor) }
    elseif ($tipo -eq 'K') {
      $t = @($valor -split ',' | ForEach-Object { [byte]$_ })
      foreach ($k in $t) { tecla $k 0 }
      Start-Sleep -Milliseconds 40
      [array]::Reverse($t)
      foreach ($k in $t) { tecla $k 2 }
    }
    elseif ($tipo -eq '?') { [Console]::WriteLine([Pc]::Get()) }
  } catch { [Console]::Error.WriteLine($_.Exception.Message) }
}`, r => { const n = parseInt(r, 10); if (!Number.isNaN(n)) volume = n; });

const lerGpu = ajudante(`
while ($null -ne [Console]::In.ReadLine()) {
  $s = (Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter "Name LIKE '%engtype_3D'" |
    Measure-Object UtilizationPercentage -Sum).Sum
  [Console]::WriteLine([int]$s)
}`, r => { const n = parseInt(r, 10); gpu = Number.isNaN(n) ? null : Math.min(n, 100); });

const som = ajudante(`
Add-Type -AssemblyName PresentationCore
$sons = @{}
while ($null -ne ($linha = [Console]::In.ReadLine())) {
    $vol = 100
  if ($linha.Contains(';')) { $vol, $linha = $linha -split ';', 2 }
  $arquivo = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($linha))
  if (-not $sons.ContainsKey($arquivo)) {
    $p = New-Object System.Windows.Media.MediaPlayer
    $p.Open([Uri]$arquivo)
    $sons[$arquivo] = $p
  }
    $p = $sons[$arquivo]
  $tocando = $p.Position.Ticks -gt 0 -and
    (-not $p.NaturalDuration.HasTimeSpan -or $p.Position -lt $p.NaturalDuration.TimeSpan)
  $p.Stop()
  if (-not $tocando) { $p.Volume = [double]$vol / 100; $p.Play() }
}`, () => { });

let app = '';
const arqIcone = path.join(os.tmpdir(), 'pocketdeck-icone.png');
const lerApp = ajudante(`
Add-Type -AssemblyName System.Drawing
$api = Add-Type -Name Janela -Namespace Deck -PassThru -MemberDefinition '
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint id);'
$destino = '${arqIcone.replace(/'/g, "''")}'
$ultimo = $null
while ($null -ne [Console]::In.ReadLine()) {
  $idp = [uint32]0
  [void]$api::GetWindowThreadProcessId($api::GetForegroundWindow(), [ref]$idp)
  $p = Get-Process -Id $idp -ErrorAction SilentlyContinue
  $nome = if ($p.Description) { $p.Description } elseif ($p) { $p.ProcessName } else { '-' }
  if ($p.Path -ne $ultimo) {
    $ultimo = $p.Path
    try { [System.Drawing.Icon]::ExtractAssociatedIcon($p.Path).ToBitmap().Save($destino, [System.Drawing.Imaging.ImageFormat]::Png) }
    catch { Remove-Item $destino -ErrorAction SilentlyContinue }
  }
  [Console]::WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($nome)))
}`, r => { app = Buffer.from(r, 'base64').toString('utf8'); });

let musica = null;
let ultimoErroCapa = '';
const arqCapa = path.join(os.tmpdir(), 'pocketdeck-capa.bin');
try { fs.unlinkSync(arqCapa); } catch { }
const lerMusica = ajudante(`
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*' })[0]
function Aguardar($op, $tipo) {
  $t = $asTask.MakeGenericMethod($tipo).Invoke($null, @($op))
  $t.Wait(-1) | Out-Null
  $t.Result
}
$lerFluxo = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IInputStream' } | Select-Object -First 1
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]
$gerente = Aguardar ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$destino = '${arqCapa.replace(/'/g, "''")}'
$erroCapa = '';
$ultimo = ''; $versaoCapa = 0; $temCapa = $false; $tentativas = 0
while ($null -ne [Console]::In.ReadLine()) {
  $r = @{ ok = $false }
  try {
    $s = $gerente.GetCurrentSession()
    if ($s) {
      $p = Aguardar ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $info = $s.GetPlaybackInfo()
      $linha = $s.GetTimelineProperties()
      $chave = "$($p.Title)|$($p.Artist)|$($s.SourceAppUserModelId)"
      if ($chave -ne $ultimo) {
        $ultimo = $chave
        $temCapa = $false; $tentativas = 5
        Remove-Item $destino -ErrorAction SilentlyContinue
        $versaoCapa++
      }
      if (-not $temCapa -and $tentativas -gt 0) {
        $tentativas--
        try {
          if ($p.Thumbnail) {
            $fluxo = Aguardar ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
            $ms = New-Object System.IO.MemoryStream
            $lerFluxo.Invoke($null, @($fluxo)).CopyTo($ms)
            if ($ms.Length -gt 0) {
              [IO.File]::WriteAllBytes($destino, $ms.ToArray())
              $temCapa = $true; $versaoCapa++
            }
          }else { $erroCapa = 'sem Thumbnail' }
        } catch { $erroCapa = $_.Exception.Message}
      }
            $dur = [int]$linha.EndTime.TotalSeconds
      $pos = $linha.Position.TotalSeconds
      if ($info.PlaybackStatus -eq 'Playing') { $pos += ([DateTimeOffset]::Now - $linha.LastUpdatedTime).TotalSeconds }
      if ($dur -gt 0) { $pos = [Math]::Min($pos, $dur) }
      $pos = [Math]::Max(0, $pos)
      $r = @{ ok = $true; titulo = $p.Title; artista = $p.Artist
        tocando = ($info.PlaybackStatus -eq 'Playing')
        pos = [int]$pos; dur = $dur
        capa = $versaoCapa; temCapa = $temCapa; erroCapa = $erroCapa }
    }
  } catch { [Console]::Error.WriteLine($_.Exception.Message) }
  [Console]::WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($r | ConvertTo-Json -Compress))))
}`, r => {
  try {
    const m = JSON.parse(Buffer.from(r, 'base64').toString('utf8'));
    if (m.ok && m.erroCapa && !m.temCapa && m.erroCapa !== ultimoErroCapa) {
      ultimoErroCapa = m.erroCapa;
      console.log('Capa:', m.erroCapa);
    }
    musica = m.ok ? m : null;
  } catch { }
});

const lerCpu = () => os.cpus().reduce((t, { times }) => ({
  parado: t.parado + times.idle,
  total: t.total + times.user + times.nice + times.sys + times.idle + times.irq
}), { parado: 0, total: 0 });
let anterior = lerCpu(), cpu = 0, ultimoPedido = 0;


setInterval(() => {
  if (Date.now() - ultimoPedido > 8000) return;
  const agora = lerCpu();
  const total = agora.total - anterior.total;
  if (total) cpu = Math.round(100 * (1 - (agora.parado - anterior.parado) / total));
  anterior = agora;
  lerGpu('g');
}, 3000);

setInterval(() => {
  if (Date.now() - ultimoPedido < 8000) lerMusica('m');
}, 1000);

function executar(b) {
  if (b.pararSom) return som('PARAR');
  if (b.som) return som(`${config.soundboard.volume};` + Buffer.from(arq('sons/' + b.som)).toString('base64'));
  if (b.abrir)
    spawn('cmd', ['/c', `start "" "${b.abrir}"`], { windowsVerbatimArguments: true, windowsHide: true });
  else if (b.atalho || b.midia) controle('K ' + (b.atalho || [b.midia]).map(Number).join(','));
  else if (b.teclas) controle('S ' + b.teclas);
}

const configStream = (() => { try { return lerJson('stream.json'); } catch { return {}; } })();
const OBS_URL = `ws://127.0.0.1:${configStream.obs?.porta || 4455}`;
const OBS_SENHA = configStream.obs?.senha || '';
const obs = {
  ws: null, pronto: false, erro: '', ultimoUso: 0, proximoId: 1,
  cenas: [], cenaAtual: '', entradas: new Map(), pedidos: new Map()
};

function obsPedir(tipo, dados = {}) {
  return new Promise((ok, erro) => {
    if (!obs.pronto) return erro(new Error('OBS desconectado'));
    const id = String(obs.proximoId++);
    const t = setTimeout(() => { obs.pedidos.delete(id); erro(new Error('OBS não respondeu')); }, 3000);
    obs.pedidos.set(id, { ok, erro, t });
    obs.ws.send(JSON.stringify({ op: 6, d: { requestType: tipo, requestId: id, requestData: dados } }));
  });
}

async function obsCarregarCenas() {
  const r = await obsPedir('GetSceneList');
  obs.cenaAtual = r.currentProgramSceneName;
  obs.cenas = r.scenes.sort((a, b) => b.sceneIndex - a.sceneIndex).map(c => c.sceneName);
}

async function obsCarregarEntradas() {
  const { inputs } = await obsPedir('GetInputList');
  const lidas = new Map();
  await Promise.all(inputs.map(async ({ inputName }) => {
    try {
      const [m, v] = await Promise.all([
        obsPedir('GetInputMute', { inputName }), obsPedir('GetInputVolume', { inputName })]);
      lidas.set(inputName, { mudo: m.inputMuted, mul: v.inputVolumeMul });
    } catch { }
  }));
  obs.entradas = new Map(inputs.map(i => i.inputName).filter(n => lidas.has(n)).map(n => [n, lidas.get(n)]));
}

function obsEvento({ eventType, eventData: e = {} }) {
  const entrada = obs.entradas.get(e.inputName);
  if (eventType === 'InputMuteStateChanged' && entrada) entrada.mudo = e.inputMuted;
  else if (eventType === 'InputVolumeChanged' && entrada) entrada.mul = e.inputVolumeMul;
  else if (eventType === 'CurrentProgramSceneChanged') obs.cenaAtual = e.sceneName;
  else if (eventType === 'SceneListChanged') obsCarregarCenas().catch(() => { });
  else if (['InputCreated', 'InputRemoved', 'InputNameChanged'].includes(eventType))
    obsCarregarEntradas().catch(() => { });
}

function obsConectar() {
  if (obs.ws) return;
  let ws;
  try { ws = new WebSocket(OBS_URL, 'obswebsocket.json'); } catch { return; }
  obs.ws = ws;
  const fechou = ev => {
    if (obs.ws !== ws) return;
    obs.ws = null; obs.pronto = false;
    obs.erro = ev?.code === 4009 ? 'Senha do OBS incorreta' : '';
    for (const p of obs.pedidos.values()) { clearTimeout(p.t); p.erro(new Error('OBS desconectado')); }
    obs.pedidos.clear();
  };
  ws.onclose = fechou;
  ws.onerror = () => fechou();
  ws.onmessage = ev => {
    let m;
    try { m = JSON.parse(String(ev.data)); } catch { return; }
    const { op, d } = m;
    if (op === 0) {
      const ident = { rpcVersion: 1, eventSubscriptions: 12 };
      if (d.authentication) {
        const sha = t => crypto.createHash('sha256').update(t).digest('base64');
        ident.authentication = sha(sha(OBS_SENHA + d.authentication.salt) + d.authentication.challenge);
      }
      ws.send(JSON.stringify({ op: 1, d: ident }));
    } else if (op === 2) {
      obs.pronto = true; obs.erro = '';
      Promise.all([obsCarregarCenas(), obsCarregarEntradas()]).catch(e => console.error('OBS:', e.message));
    } else if (op === 5) obsEvento(d);
    else if (op === 7) {
      const p = obs.pedidos.get(d.requestId);
      if (!p) return;
      obs.pedidos.delete(d.requestId);
      clearTimeout(p.t);
      if (d.requestStatus.result) p.ok(d.responseData || {});
      else p.erro(new Error(d.requestStatus.comment || 'Erro do OBS'));
    }
  };
}
setInterval(() => { if (!obs.ws && Date.now() - obs.ultimoUso < 15000) obsConectar(); }, 3000);

const estadoStream = () => {
  const ocultas = configStream.ocultarCenas || [];
  const mostrar = configStream.volumes || configStream.mutar;
  const todas = [...obs.entradas].map(([nome, e]) =>
    ({ nome, mudo: e.mudo, volume: Math.round(Math.cbrt(e.mul) * 100) }));
  return {
    conectado: obs.pronto, erro: obs.erro,
    cenas: obs.cenas.filter(c => !ocultas.includes(c)), cenaAtual: obs.cenaAtual,
    entradas: mostrar?.length ? mostrar.map(n => todas.find(e => e.nome === n)).filter(Boolean) : todas,
    mudos: Object.fromEntries(todas.map(e => [e.nome, e.mudo])),
    mutar: configStream.mutar || []
  };
};

const TWITCH_URL = configStream.twitch?.url || 'wss://irc-ws.chat.twitch.tv:443';
const TWITCH_CANAL = String(configStream.twitch?.canal || '').toLowerCase().replace(/^#/, '');
const chat = { ws: null, pronto: false, ultimoUso: 0, proximo: 1, msgs: [] };


const SONS = configStream.sons || {};

const ARQ_CONFIG = arq('config.local.json');
const AVISO = { on: true, vol: 100 };
const PADRAO = {
  soundboard: { volume: 100 },
  alertas: {
    intervaloMensagem: SONS.intervaloMensagem ?? 2,
    mensagem: { on: true, vol: 70 }, follow: { ...AVISO }, sub: { ...AVISO }, raid: { ...AVISO }, bits: { ...AVISO }
  },
  stream: { bannerSeg: 5, fonteChat: 14, contador: true },
  descanso: { esperaMin: 2, trocaSeg: 15, pausaSeg: 30, prazos: true, musica: true },
  toque: { atrasoMs: 600, vibrar: true }
};
const LIMITES = {
  'soundboard.volume': [0, 100], 'alertas.intervaloMensagem': [0, 30], 'alertas.*.vol': [0, 100],
  'stream.bannerSeg': [2, 15], 'stream.fonteChat': [10, 28],
  'descanso.esperaMin': [0, 30], 'descanso.trocaSeg': [5, 60], 'descanso.pausaSeg': [10, 120],
  'toque.atrasoMs': [0, 1500]
};
function limparConfig(padrao, valor, caminho = '') {
  const r = {};
  for (const k of Object.keys(padrao)) {
    const p = padrao[k], v = valor?.[k], c = caminho + k;
    if (typeof p === 'object') r[k] = limparConfig(p, v, c + '.');
    else if (typeof p === 'boolean') r[k] = typeof v === 'boolean' ? v : p;
    else {
      const [min, max] = LIMITES[c] || LIMITES[c.replace(/^alertas\.\w+\./, 'alertas.*.')] || [0, 1e9];
      const n = Number(v);
      r[k] = v !== null && v !== '' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : p;
    }
  }
  return r;
}
const mesclarConfig = (a, b) => {
  const r = { ...a };
  for (const k in b) r[k] = b[k] && typeof b[k] === 'object' ? mesclarConfig(a?.[k], b[k]) : b[k];
  return r;
};
let config;
try { config = limparConfig(PADRAO, JSON.parse(fs.readFileSync(ARQ_CONFIG, 'utf8'))); }
catch { config = limparConfig(PADRAO, {}); }

function salvarConfig(entrada) {
  config = limparConfig(PADRAO, mesclarConfig(config, entrada));
  try { fs.writeFileSync(ARQ_CONFIG, JSON.stringify(config, null, 2)); } catch (e) { console.error(e.message); }
}

const existeSom = tipo => typeof SONS[tipo] === 'string' && fs.existsSync(path.join(arq('sons'), SONS[tipo]));
const estadoConfig = () => ({
  ...config,
  existe: {
    soundboard: botoes().some(b => b.som),
    ...Object.fromEntries(['mensagem', 'follow', 'sub', 'raid', 'bits'].map(t => [t, existeSom(t)]))
  }
});
let tocarSom = null;
const ultimoSom = {};

function iniciarSom() {
  let exe = 'powershell';
  if (SONS.saidaSeparada) {
    const original = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const copia = arq('ps-alertas.exe');
    try { if (!fs.existsSync(copia)) fs.copyFileSync(original, copia); exe = copia; } catch (e) { console.error(e.message); }
  }
  return ajudante(`
Add-Type -AssemblyName PresentationCore
$sons = @{}
while ($null -ne ($linha = [Console]::In.ReadLine())) {
    $vol = 100
  if ($linha.Contains(';')) { $vol, $linha = $linha -split ';', 2 }
  $arquivo = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($linha))
  if (-not $sons.ContainsKey($arquivo)) {
    $p = New-Object System.Windows.Media.MediaPlayer
    $p.Open([Uri]$arquivo)
    $sons[$arquivo] = $p
  }
  $p = $sons[$arquivo]
  $p.Stop()
  $p.Volume = [double]$vol / 100
  $p.Play()
}`, () => { }, exe);
}

function tocarArquivo(nome, volume) {
  const arquivo = path.join(arq('sons'), nome);
  if (!fs.existsSync(arquivo)) return false;
  tocarSom ??= iniciarSom();
  tocarSom(`${volume};` + Buffer.from(arquivo).toString('base64'));
  return true;
}

function tocarAlerta(m) {
  const nome = SONS[m.tipo];
  const ajuste = config.alertas[m.tipo];
  if (!nome || typeof nome !== 'string' || !ajuste?.on || Date.now() - chat.ultimoUso > 15000) return;
  if (m.tipo === 'mensagem') {
    if ((SONS.ignorar || []).some(u => String(u).toLowerCase() === String(m.nome).toLowerCase())) return;
    if (Date.now() - (ultimoSom.mensagem || 0) < config.alertas.intervaloMensagem * 1000) return;
    ultimoSom.mensagem = Date.now();
  }
  tocarArquivo(nome, ajuste.vol);
}

function testarSom(tipo, volume) {
  if (tipo === 'soundboard') {
    const b = botoes().find(x => x.som);
    if (!b) return false;
    som(`${volume};` + Buffer.from(arq('sons/' + b.som)).toString('base64'));
    return true;
  }
  return typeof SONS[tipo] === 'string' && tocarArquivo(SONS[tipo], volume);
}

function chatAdicionar(m) {
  chat.msgs.push({ ...m, id: chat.proximo++ });
  if (chat.msgs.length > 100) chat.msgs.shift();
  if (m.tipo) tocarAlerta(m);
}

const desescapar = v => v.replace(/\\(.)/g, (_, c) => ({ s: ' ', ':': ';', r: '', n: '' }[c] ?? c));

function chatLinha(linha, ws) {
  const tags = {};
  if (linha[0] === '@') {
    const i = linha.indexOf(' ');
    for (const kv of linha.slice(1, i).split(';')) {
      const j = kv.indexOf('=');
      tags[j < 0 ? kv : kv.slice(0, j)] = j < 0 ? '' : desescapar(kv.slice(j + 1));
    }
    linha = linha.slice(i + 1);
  }
  if (linha.startsWith('PING')) return ws.send('PONG :tmi.twitch.tv');
  const m = linha.match(/^(?::(\S+) )?(\S+) (\S+)(?: :(.*))?$/);
  if (!m) return;
  const [, prefixo, comando, , texto = ''] = m;
  const nome = tags['display-name'] || (prefixo || '').split('!')[0];
  const alerta = (icone, t, tipo) => chatAdicionar({ alerta: true, icone, texto: t, tipo });
  if (comando === '001') chat.pronto = true;
  else if (comando === 'PRIVMSG') {
    const bits = Number(tags.bits) || 0;
    if (bits) alerta('💎', `${nome} enviou ${bits} bits`, 'bits');
    chatAdicionar({
      nome, cor: tags.color || '',
      texto: texto.replace(/^\x01ACTION (.*)\x01$/, '$1').slice(0, 300),
      tipo: bits ? '' : 'mensagem'
    });
  } else if (comando === 'USERNOTICE') {
    const extra = texto ? ` — "${texto.slice(0, 200)}"` : '';
    const id = tags['msg-id'];
    if (id === 'sub') alerta('⭐', `${nome} se inscreveu${extra}`);
    else if (id === 'resub')
      alerta('⭐', `${nome} renovou a inscrição (${tags['msg-param-cumulative-months']} meses)${extra}`);
    else if (id === 'subgift' && !tags['msg-param-community-gift-id'])
      alerta('🎁', `${nome} deu uma inscrição para ${tags['msg-param-recipient-display-name']}`);
    else if (id === 'submysterygift')
      alerta('🎁', `${nome} deu ${tags['msg-param-mass-gift-count']} inscrições`);
    else if (id === 'raid')
      alerta('🚀', `${tags['msg-param-displayName'] || nome} fez uma raid com ${tags['msg-param-viewerCount']} pessoas`);
  }
}

function chatConectar() {
  if (!TWITCH_CANAL || chat.ws) return;
  let ws;
  try { ws = new WebSocket(TWITCH_URL); } catch { return; }
  chat.ws = ws;
  const fechou = () => { if (chat.ws === ws) { chat.ws = null; chat.pronto = false; } };
  ws.onopen = () => {
    ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
    ws.send('PASS SCHMOOPIIE');
    ws.send(`NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`);
    ws.send(`JOIN #${TWITCH_CANAL}`);
  };
  ws.onclose = fechou;
  ws.onerror = () => fechou();
  ws.onmessage = ev => { for (const l of String(ev.data).split('\r\n')) if (l) chatLinha(l, ws); };
}
setInterval(() => { if (!chat.ws && Date.now() - chat.ultimoUso < 15000) chatConectar(); }, 5000);


const TW_CLIENT = configStream.twitch?.clientId || '';
const TW_ID = process.env.TW_ID_URL || 'https://id.twitch.tv';
const TW_API = process.env.TW_API_URL || 'https://api.twitch.tv/helix';
const TW_EVENTOS = process.env.TW_EVENTOS_URL || 'wss://eventsub.wss.twitch.tv/ws';
const ARQ_TOKEN = arq('twitch-token.json');
const tw = { token: null, auth: null, canalId: '', espectadores: null, ws: null, ultimoMsg: 0, espera: 0, ocupado: false };
try { tw.token = JSON.parse(fs.readFileSync(ARQ_TOKEN, 'utf8')); } catch { }

const twPost = async (url, dados) => {
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams(dados) });
  return await r.json().catch(() => ({}));
};

function twSalvar(t) {
  tw.token = { access_token: t.access_token, refresh_token: t.refresh_token, expira: Date.now() + (t.expires_in - 60) * 1000 };
  fs.writeFileSync(ARQ_TOKEN, JSON.stringify(tw.token));
}

async function twAutorizar() {
  if (tw.auth) return;
  const escopo = 'moderator:read:followers';
  try {
    const d = await twPost(`${TW_ID}/oauth2/device`, { client_id: TW_CLIENT, scopes: escopo });
    if (!d.device_code) throw new Error(d.message || 'resposta inesperada');
    tw.auth = { codigo: d.user_code, uri: d.verification_uri };
    console.log(`Twitch: abra ${d.verification_uri} e digite o código ${d.user_code}`);
    const limite = Date.now() + d.expires_in * 1000;
    while (Date.now() < limite) {
      await new Promise(r => setTimeout(r, (d.interval || 5) * 1000));
      const t = await twPost(`${TW_ID}/oauth2/token`, {
        client_id: TW_CLIENT, scopes: escopo, device_code: d.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
      });
      if (t.access_token) { twSalvar(t); console.log('Twitch: autorizado!'); break; }
      if (t.message !== 'authorization_pending') break;
    }
  } catch (e) { console.log('Twitch: falha na autorização:', e.message); }
  tw.auth = null;
  if (!tw.token) tw.espera = Date.now() + 30000;
}

async function twToken() {
  if (!tw.token) return null;
  if (Date.now() < tw.token.expira) return tw.token.access_token;
  const t = await twPost(`${TW_ID}/oauth2/token`, {
    client_id: TW_CLIENT, grant_type: 'refresh_token', refresh_token: tw.token.refresh_token
  });
  if (t.access_token) { twSalvar(t); return t.access_token; }
  if (t.status === 400 || t.status === 401) {
    tw.token = null;
    try { fs.unlinkSync(ARQ_TOKEN); } catch { }
  }
  return null;
}

async function twApi(caminho, opcoes = {}) {
  const token = await twToken();
  if (!token) return null;
  const r = await fetch(TW_API + caminho, {
    ...opcoes,
    headers: { Authorization: 'Bearer ' + token, 'Client-Id': TW_CLIENT, 'Content-Type': 'application/json' }
  });
  return await r.json().catch(() => null);
}

function twEventos(url = `${TW_EVENTOS}?keepalive_timeout_seconds=30`, antigo = null) {
  let ws;
  try { ws = new WebSocket(url); } catch { return; }
  if (!antigo) tw.ws = ws;
  tw.ultimoMsg = Date.now();
  const fechou = () => { if (tw.ws === ws) tw.ws = null; };
  ws.onclose = fechou;
  ws.onerror = () => fechou();
  ws.onmessage = async ev => {
    tw.ultimoMsg = Date.now();
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    const tipo = m.metadata?.message_type;
    if (tipo === 'session_welcome') {
      if (antigo) { tw.ws = ws; antigo.onmessage = null; antigo.close(); return; }
      const r = await twApi('/eventsub/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          type: 'channel.follow', version: '2',
          condition: { broadcaster_user_id: tw.canalId, moderator_user_id: tw.canalId },
          transport: { method: 'websocket', session_id: m.payload.session.id }
        })
      });
      if (!r?.data) {
        console.log('Twitch: não consegui ativar o alerta de follow:', r?.message || 'sem resposta');
        tw.espera = Date.now() + 60000;
        ws.close();
      }
    } else if (tipo === 'session_reconnect') twEventos(m.payload.session.reconnect_url, ws);
    else if (tipo === 'notification' && m.metadata.subscription_type === 'channel.follow')
      chatAdicionar({ alerta: true, icone: '💜', texto: `${m.payload.event.user_name} seguiu o canal`, tipo: 'follow' });
  };
}

let twUltimaConsulta = 0;
setInterval(async () => {
  if (!TW_CLIENT || !TWITCH_CANAL || tw.ocupado || Date.now() - chat.ultimoUso > 15000) return;
  tw.ocupado = true;
  try {
    if (tw.ws && Date.now() - tw.ultimoMsg > 45000) { tw.ws.onmessage = null; tw.ws.close(); tw.ws = null; }
    if (!tw.token) { if (Date.now() >= tw.espera) twAutorizar(); return; }
    if (!tw.canalId) {
      const u = await twApi(`/users?login=${encodeURIComponent(TWITCH_CANAL)}`);
      tw.canalId = u?.data?.[0]?.id || '';
      if (!tw.canalId) return;
    }
    if (!tw.ws && Date.now() >= tw.espera) twEventos();
    if (Date.now() - twUltimaConsulta > 30000) {
      twUltimaConsulta = Date.now();
      const s = await twApi(`/streams?user_login=${encodeURIComponent(TWITCH_CANAL)}`);
      if (s?.data) tw.espectadores = s.data[0]?.viewer_count ?? null;
    }
  } catch { } finally { tw.ocupado = false; }
}, 5000);

const versao = () => ['index.html', 'botoes.json', 'img/fundo.gif']
  .map(n => fs.existsSync(arq(n)) ? fs.statSync(arq(n)).mtimeMs : 0).join('-');

let celular = null;

let erros = 0, bloqueadoAte = 0;

http.createServer((req, res) => {
  const responder = (status, corpo, tipo = 'application/json') => {
    res.writeHead(status, { 'Content-Type': tipo + '; charset=utf-8' });
    res.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
  };
  try {
    if (req.url === '/style.css' || req.url === '/script.js')
      return responder(200, fs.readFileSync(arq(req.url.slice(1)), 'utf8'),
        req.url.endsWith('.css') ? 'text/css' : 'text/javascript');
    if (req.url === '/') return responder(200, fs.readFileSync(arq('index.html'), 'utf8'), 'text/html');
    const img = req.url.match(/^\/img\/([\w-]+)\.(jpg|png|gif|webp)$/);
    if (img) {
      const dados = fs.readFileSync(arq(`img/${img[1]}.${img[2]}`));
      res.writeHead(200, { 'Content-Type': 'image/' + img[2].replace('jpg', 'jpeg') });
      return res.end(dados);
    }
    if (Date.now() < bloqueadoAte) return responder(429, { erro: 'Aguarde um minuto' });
    if (req.headers['x-pin'] !== PIN) {
      if (++erros >= 5) { erros = 0; bloqueadoAte = Date.now() + 60000; }
      return responder(401, { erro: 'PIN incorreto' });
    }
    erros = 0;

    if (req.method === 'POST' && req.url === '/celular') {
      let corpo = '';
      req.on('data', d => { corpo += d; if (corpo.length > 2000) req.destroy(); });
      req.on('end', () => {
        try {
          const b = JSON.parse(corpo);
          celular = { nivel: b.percentage, temp: b.temperature, carregando: b.plugged !== 'UNPLUGGED', em: Date.now() };
        } catch { }
        responder(200, { ok: true });
      });
      return;
    }

    const botaoMidia = req.url.match(/^\/midia\/(ant|play|prox|menos|mais)$/);
    if (req.method === 'POST' && botaoMidia) {
      const codigos = { ant: 177, play: 179, prox: 176, menos: 174, mais: 175 };
      controle('K ' + codigos[botaoMidia[1]]);
      return responder(200, { ok: true });
    }
    if (req.url.startsWith('/capa')) {
      if (!musica?.temCapa || !fs.existsSync(arqCapa)) return responder(404, { erro: 'Sem capa' });
      const dados = fs.readFileSync(arqCapa);
      res.writeHead(200, { 'Content-Type': dados[0] === 0x89 ? 'image/png' : 'image/jpeg', 'Cache-Control': 'no-store' });
      return res.end(dados);
    }

    const vol = req.url.match(/^\/volume\/(\d{1,3})$/);
    if (req.method === 'POST' && vol) {
      controle('V ' + Math.min(Number(vol[1]), 100));
      return responder(200, { ok: true });
    }
    if (req.url === '/status') {
      ultimoPedido = Date.now();
      controle('?');
      const ram = Math.round(100 * (1 - os.freemem() / os.totalmem()));
      lerApp('a');
      const icone = fs.existsSync(arqIcone) ? fs.readFileSync(arqIcone, 'base64') : '';
      return responder(200, { cpu, gpu, ram, volume, app, icone, versao: versao(), musica, celular: celular && Date.now() - celular.em < 30000 ? celular : null, });
    }

    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/config' && req.method === 'POST') {
      let corpo = '';
      req.on('data', d => { corpo += d; if (corpo.length > 5000) req.destroy(); });
      req.on('end', () => {
        try { salvarConfig(JSON.parse(corpo)); } catch { }
        responder(200, estadoConfig());
      });
      return;
    }
    if (url.pathname === '/config') return responder(200, estadoConfig());
    if (req.method === 'POST' && url.pathname === '/config/teste') {
      const v = Number(url.searchParams.get('vol'));
      const volume = url.searchParams.has('vol') && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 100;
      return responder(200, { ok: testarSom(url.searchParams.get('tipo'), volume) });
    }
    if (url.pathname === '/stream') {
      obs.ultimoUso = Date.now();
      obsConectar();
      return responder(200, estadoStream());
    }

    if (url.pathname === '/chat') {
      chat.ultimoUso = Date.now();
      chatConectar();
      const desde = Number(url.searchParams.get('desde')) || 0;
      return responder(200, {
        ativo: !!TWITCH_CANAL, conectado: chat.pronto,
        ultimo: chat.proximo - 1, msgs: chat.msgs.filter(m => m.id > desde),
        twitchApi: !!TW_CLIENT, espectadores: tw.espectadores, autorizar: tw.auth
      });
    }
    if (req.method === 'POST' && url.pathname.startsWith('/stream/')) {
      const nome = url.searchParams.get('nome') || '';
      const pct = Math.min(100, Math.max(0, Number(url.searchParams.get('pct')) || 0));
      const acao = url.pathname.slice(8);
      const tarefa = acao === 'cena' ? obsPedir('SetCurrentProgramScene', { sceneName: nome })
        : acao === 'mudo' ? obsPedir('ToggleInputMute', { inputName: nome })
          : acao === 'volume' ? obsPedir('SetInputVolume', { inputName: nome, inputVolumeMul: (pct / 100) ** 3 })
            : null;
      if (!tarefa) return responder(404, { erro: 'Não encontrado' });
      return tarefa.then(() => responder(200, { ok: true }), e => responder(502, { erro: e.message }));
    }

    if (req.url === '/prazos') {
      try {
        return responder(200, fs.existsSync(arq('prazos.json')) ? JSON.parse(fs.readFileSync(arq('prazos.json'), 'utf8')) : []);
      } catch { return responder(500, { erro: 'Confira o prazos.json' }); }
    }
    if (req.url === '/botoes')
      return responder(200, botoes().map(({ id, nome, icone, nomeAtivo, iconeAtivo, pasta, abrePasta, modoStream }) =>
        ({ id, nome, icone, nomeAtivo, iconeAtivo, pasta, abrePasta, modoStream })));
    if (req.method === 'POST' && req.url.startsWith('/acao/')) {
      const b = botoes().find(x => x.id === req.url.slice(6));
      if (!b) return responder(404, { erro: 'Botão não existe' });
      executar(b);
      return responder(200, { ok: true });
    }
    responder(404, { erro: 'Não encontrado' });
  } catch (e) {
    console.error(e.message);
    responder(500, { erro: 'Confira o botoes.json' });
  }
}).listen(PORTA, () => {
  console.log('PIN:', PIN);
  for (const i of Object.values(os.networkInterfaces()).flat())
    if (i.family === 'IPv4' && !i.internal) console.log(`Abra no telefone: http://${i.address}:${PORTA}`);
});