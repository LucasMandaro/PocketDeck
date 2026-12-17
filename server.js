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


function ajudante(script, aoResponder) {
  let p;
  const iniciar = () => {
    p = spawn('powershell', ['-NoProfile', '-EncodedCommand',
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
  if ($linha -eq 'PARAR') { foreach ($p in $sons.Values) { $p.Stop() }; continue }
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
  if (-not $tocando) { $p.Play() }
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
  if (b.som) return som(Buffer.from(arq('sons/' + b.som)).toString('base64'));
  if (b.abrir)
    spawn('cmd', ['/c', `start "" "${b.abrir}"`], { windowsVerbatimArguments: true, windowsHide: true });
  else if (b.atalho || b.midia) controle('K ' + (b.atalho || [b.midia]).map(Number).join(','));
  else if (b.teclas) controle('S ' + b.teclas);
}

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
    if (req.url === '/prazos') {
      try {
        return responder(200, fs.existsSync(arq('prazos.json')) ? JSON.parse(fs.readFileSync(arq('prazos.json'), 'utf8')) : []);
      } catch { return responder(500, { erro: 'Confira o prazos.json' }); }
    }
    if (req.url === '/botoes')
      return responder(200, botoes().map(({ id, nome, icone, nomeAtivo, iconeAtivo, pasta, abrePasta }) =>
        ({ id, nome, icone, nomeAtivo, iconeAtivo, pasta, abrePasta })));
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