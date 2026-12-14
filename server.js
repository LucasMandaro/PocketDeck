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


const botoes = () => JSON.parse(fs.readFileSync(arq('botoes.json'), 'utf8'));

function executar(b) {
  if (b.atalho) {
    const teclas = b.atalho.map(Number).join(',');
    const script = `
$api = Add-Type -Name Teclado -Namespace Deck -PassThru -MemberDefinition '
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, System.UIntPtr e);
[DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);'
$teclas = @(${teclas})
foreach ($k in $teclas) { $api::keybd_event($k, $api::MapVirtualKey($k, 0), 0, [UIntPtr]::Zero) }
Start-Sleep -Milliseconds 100
[array]::Reverse($teclas)
foreach ($k in $teclas) { $api::keybd_event($k, $api::MapVirtualKey($k, 0), 2, [UIntPtr]::Zero) }`;
    spawn('powershell', ['-NoProfile', '-EncodedCommand',
      Buffer.from(script, 'utf16le').toString('base64')]);
    return;
  }
  let p;
  if (b.abrir) {
    p = spawn('cmd', ['/c', `start "" "${b.abrir}"`], { windowsVerbatimArguments: true });
  } else {

    const script = b.midia
      ? `(New-Object -ComObject WScript.Shell).SendKeys([string][char]${Number(b.midia)})`
      : '(New-Object -ComObject WScript.Shell).SendKeys($env:TECLAS)';
    p = spawn('powershell', ['-NoProfile', '-Command', script],
      { env: { ...process.env, TECLAS: b.teclas || '' } });
  }
  p.on('error', e => console.error('Falha ao executar:', e.message));
}

let erros = 0, bloqueadoAte = 0;

const lerCpu = () => os.cpus().reduce((t, { times }) => ({
  parado: t.parado + times.idle,
  total: t.total + times.user + times.nice + times.sys + times.idle + times.irq
}), { parado: 0, total: 0 });

let anterior = lerCpu(), cpu = 0;
setInterval(() => {
  const agora = lerCpu();
  const total = agora.total - anterior.total;
  if (total) cpu = Math.round(100 * (1 - (agora.parado - anterior.parado) / total));
  anterior = agora;
}, 2000);

let gpu = null;
function lerGpu() {
  const script = "$s = (Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Where-Object Name -like '*engtype_3D' | Measure-Object UtilizationPercentage -Sum).Sum; [int]$s";
  require('child_process').execFile('powershell', ['-NoProfile', '-Command', script],
    { windowsHide: true, timeout: 10000 }, (erro, saida) => {
      const n = parseInt(saida, 10);
      gpu = erro || Number.isNaN(n) ? null : Math.min(n, 100);
      setTimeout(lerGpu, 3000);
    });
}
lerGpu();

const codigoAudio = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IVol {
  void a(); void b(); void c(); void d();
  void Set(float v, Guid g);
  void e();
  void Get(out float v);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDev { void Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IEnum { void a(); void GetDefault(int fluxo, int papel, out IDev d); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerador {}
public static class Audio {
  static IVol Vol() {
    IDev d; ((IEnum)new Enumerador()).GetDefault(0, 1, out d);
    Guid id = typeof(IVol).GUID; object o; d.Activate(ref id, 23, IntPtr.Zero, out o);
    return (IVol)o;
  }
  public static void Set(int v) { Vol().Set(v / 100f, Guid.Empty); }
  public static int Get() { float v; Vol().Get(out v); return (int)Math.Round(v * 100); }
}
'@
while ($null -ne ($linha = [Console]::In.ReadLine())) {
  if ($linha -ne '?') { [Audio]::Set([int]$linha) }
  [Console]::WriteLine([Audio]::Get())
}`;


const audio = spawn('powershell', ['-NoProfile', '-EncodedCommand',
  Buffer.from(codigoAudio, 'utf16le').toString('base64')], { windowsHide: true });
let volume = null;
audio.stdout.on('data', d => {
  const n = parseInt(String(d).trim().split(/\s+/).pop(), 10);
  if (!Number.isNaN(n)) volume = n;
});
audio.stderr.on('data', d => console.error('Volume:', String(d)));

http.createServer((req, res) => {
  const responder = (status, corpo, tipo = 'application/json') => {
    res.writeHead(status, { 'Content-Type': tipo + '; charset=utf-8' });
    res.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
  };
  try {
    if (req.url === '/') return responder(200, fs.readFileSync(arq('index.html'), 'utf8'), 'text/html');
    if (req.url === '/versao') {
      const v = ['index.html', 'botoes.json', 'img/fundo.jpg']
        .map(n => fs.existsSync(arq(n)) ? fs.statSync(arq(n)).mtimeMs : 0);
      return responder(200, { v: v.join('-') });
    }
    const achou = req.url.match(/^\/img\/([\w-]+)\.(jpg|png|gif|webp)$/);
    if (achou) {
      const imagem = fs.readFileSync(arq(`img/${achou[1]}.${achou[2]}`));
      res.writeHead(200, { 'Content-Type': 'image/' + achou[2].replace('jpg', 'jpeg') });
      return res.end(imagem);
    }
    if (Date.now() < bloqueadoAte) return responder(429, { erro: 'Aguarde um minuto' });
    if (req.headers['x-pin'] !== PIN) {
      if (++erros >= 5) { erros = 0; bloqueadoAte = Date.now() + 60000; }
      return responder(401, { erro: 'PIN incorreto' });
    }
    erros = 0;
    const vol = req.url.match(/^\/volume\/(\d{1,3})$/);
    if (req.method === 'POST' && vol) {
      audio.stdin.write(Math.min(Number(vol[1]), 100) + '\n');
      return responder(200, { ok: true });
    }
    if (req.url === '/status') {
      audio.stdin.write('?\n');
      return responder(200, { cpu, gpu, ram: Math.round(100 * (1 - os.freemem() / os.totalmem())) });
    }
    if (req.url === '/botoes')
      return responder(200, botoes().map(({ id, nome, icone, nomeAtivo, iconeAtivo }) =>
        ({ id, nome, icone, nomeAtivo, iconeAtivo })));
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
