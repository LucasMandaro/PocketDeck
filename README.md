# PocketDeck

Transforme um celular antigo em um deck para controlar o PC pelo navegador.

## Recursos

- Botões para abrir programas e sites e enviar atalhos
- Barra de volume
- Monitor de CPU, GPU, RAM e relógio
- Soundboard para tocar sons no PC e no microfone
- Pastas de botões
- Tela de descanso com relógio, medidores, o app em uso, prazos e o player de música com capa
- Bateria e temperatura do celular
- Modo stream: volumes e cenas do OBS, chat da Twitch, contador de espectadores, alertas de follow e sons para cada alerta
- Configurações pelo celular (engrenagem): volume do soundboard e dos alertas, tela de descanso e toque

## Requisitos

- Windows 10 ou superior
- [Node.js](https://nodejs.org) versão 22 ou superior
- Celular e PC na mesma rede Wi-Fi
- OBS Studio 28 ou superior (só para o modo stream)

## Como usar

1. Baixe o projeto e abra o terminal na pasta dele.
2. Rode `node server.js`.
3. Se o Firewall do Windows perguntar, permita apenas em **redes privadas**.
4. No celular, abra o endereço mostrado no terminal (ex.: `http://192.168.0.10:3000`). Se aparecer mais de um, use o da sua rede Wi-Fi.
5. Digite o PIN. Ele é criado na primeira execução e fica salvo em `pin.txt`.

### Rodar em segundo plano

Depois do primeiro teste, feche o terminal e dê dois cliques em `iniciar.vbs`.

- **Iniciar com o Windows:** aperte `Win + R`, digite `shell:startup` e coloque ali um atalho do `iniciar.vbs`.
- **Parar:** no Gerenciador de Tarefas, finalize o `node.exe`.

## Usa Voicemeeter?

Com o Voicemeeter, a barra de volume se move, mas o som não muda. Para resolver:

1. Instale o [Voicemeeter Windows Volume](https://github.com/Frosthaven/voicemeeter-windows-volume) (programa de terceiros).
2. No ícone dele, perto do relógio, abra **Bind Windows Volume To...** e escolha o que a barra vai controlar, como a saída **Hardware A1**.
3. Em **Settings**, ative **Limit Max Gain To 0dB** e a opção de iniciar com o Windows.

A barra acompanha o volume do Windows, mas não as mudanças feitas dentro do Voicemeeter. Teste com o volume baixo.

## O que você talvez precise alterar

Os botões ficam em `botoes.json`. Nos caminhos, use barras duplas (`\\`).

### Programas em outros lugares

Se um botão não abrir o programa, procure-o no Menu Iniciar, clique com o botão direito, escolha **Abrir local do arquivo** e copie o caminho do atalho para o campo `abrir`.

Exemplos comuns (confira no seu PC):

| Programa | Valor de `abrir` |
|---|---|
| Spotify (instalador) | `%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Spotify` |
| Discord | `%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Discord` |
| OBS Studio | `C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\OBS Studio` |

### Atalhos

Os atalhos precisam ser iguais no `botoes.json` e no programa. Para mutar o Discord, crie o atalho **Alternar mudo** com `Ctrl+Shift+F8`.

Se o programa estiver rodando como administrador, o atalho pode não funcionar.

## Soundboard

1. Crie a pasta `sons`, ao lado do `server.js`, e coloque nela seus arquivos `.mp3` ou `.wav`.
2. Crie um botão no `botoes.json` com o nome exato do arquivo:

```json
{ "id": "grito", "nome": "FAAH", "icone": "😱", "som": "FAAH.mp3" }
```

Um toque toca o som, e outro toque enquanto ele toca, para.
O volume dos sons se ajusta pela engrenagem ⚙️, na aba **Soundboard**.

### Sair no microfone (Voicemeeter Banana)

1. Toque um som e, no Windows, abra **Configurações > Sistema > Som > Volume do app e preferências do dispositivo**.
2. Em **Windows PowerShell**, escolha como saída uma entrada virtual que não seja a padrão do PC, como **Voicemeeter AUX Input**.
3. No Banana, ligue **A1** e **B1** na faixa dessa entrada, e **B1** na faixa do seu microfone.
4. No Discord e no OBS, use o **Voicemeeter Output** como microfone.

Se os outros não ouvirem no Discord, desative a supressão de ruído.

## Criar botões

Cada botão tem um `id` único, um `nome`, um `icone` e **uma** destas ações:

| Campo | Uso | Exemplo |
|---|---|---|
| `abrir` | Programa ou site | `"https://youtube.com"` |
| `teclas` | Atalho simples (`^` Ctrl, `+` Shift, `%` Alt) | `"^+{ESC}"` |
| `atalho` | Códigos das teclas | `[17, 16, 119]` |
| `midia` | Volume e reprodução (173, 174, 175, 179) | `179` |
| `som` | Toca um arquivo da pasta `sons` | `"aplausos.mp3"` |
| `abrePasta` | Abre uma pasta de botões | `"SoundBoard"` |
| `modoStream` | Abre o modo stream | `true` |

Para o botão alternar de aparência a cada toque, adicione `nomeAtivo` e `iconeAtivo`. Ele não lê o estado real do programa.

## Pastas

Os botões com o mesmo nome em `pasta` aparecem dentro da pasta aberta por `abrePasta`:

```json
{ "id": "soundboard", "nome": "SoundBoard", "icone": "🎛️", "abrePasta": "SoundBoard" },
{ "id": "grito", "nome": "FAAH", "icone": "😱", "som": "FAAH.mp3", "pasta": "SoundBoard" }
```

O botão **Voltar** é criado automaticamente.

## Modo stream

Controla o OBS e mostra o chat da Twitch pelo celular.

1. No OBS, abra **Ferramentas > Configurações do Servidor WebSocket**, marque **Ativar** e defina uma senha.
2. Copie `stream.exemplo.json` e dê à cópia o nome `stream.json`.
3. Preencha a porta e a senha do OBS, os nomes das suas fontes e cenas e o seu canal da Twitch:

```json
{
  "obs": { "porta": 4455, "senha": "SUA_SENHA" },
  "volumes": ["Mic/Aux", "Áudio do desktop", "Música"],
  "ocultarCenas": ["Cena de áudio"],
  "twitch": { "canal": "seucanal", "clientId": "" },
  "sons": { "mensagem": "alertas/mensagem.mp3", "follow": "alertas/follow.mp3" }
}
```

4. Adicione o botão no `botoes.json`:

```json
{ "id": "stream", "nome": "Stream", "icone": "🔴", "modoStream": true }
```

- `volumes`: as fontes que ganham uma barra de volume, na ordem escrita. Se você não colocar este campo, o deck usa a lista do `mutar`, se existir, ou mostra todas as fontes.
- `ocultarCenas`: cenas que não devem aparecer nos botões.
- `mutar` (opcional): fontes que ganham um botão de mutar na coluna das cenas, além do botão de cada barra.
- `twitch.canal`: o nome do seu canal, sem o `#`.
- `twitch.clientId` (opcional): liga o contador de espectadores e os alertas de follow. Veja a seção abaixo.
- Os nomes das fontes e das cenas precisam ser iguais aos do OBS, inclusive maiúsculas e acentos.

Se o OBS estiver fechado, aparece "OBS desconectado" e o deck reconecta sozinho quando ele abrir.

### Chat

O chat é lido sem login. Cada mensagem mostra o nome na cor da pessoa, e bits, inscrições, presentes de inscrição e raids aparecem destacados. Os emotes aparecem como texto. O deck guarda as últimas 100 mensagens. Sem o campo `twitch.canal`, o chat mostra um aviso no lugar das mensagens.

### Espectadores e alertas de follow

O chat é lido sem login, mas o contador de espectadores e os alertas de follow precisam de uma autorização única da sua conta da Twitch.

1. Em [dev.twitch.tv/console](https://dev.twitch.tv/console), crie um aplicativo. Em **OAuth Redirect URLs** coloque `http://localhost`, em **Category** escolha `Application Integration` e em **Client Type** escolha **Public**.
2. Copie o **Client ID** para `twitch.clientId` no `stream.json`.
3. Reinicie o servidor e abra o modo stream. O terminal e o topo do chat mostram um link e um código.
4. No PC, abra o link, digite o código e autorize, logado na conta dona do canal.

O contador aparece ao lado do ✕ e é atualizado a cada 30 segundos. Ele mostra `--` quando a live está offline. Follows, inscrições, raids e bits aparecem como linha no chat e como uma faixa por 5 segundos. Os alertas só chegam com o modo stream aberto.

A autorização fica em `twitch-token.json` e se renova sozinha. Se o deck ficar 30 dias sem abrir o modo stream, será preciso autorizar de novo.

### Sons dos alertas

O PC pode tocar um som diferente para cada tipo de alerta. Coloque os arquivos `.mp3` ou `.wav` na pasta `sons` (pode usar uma subpasta, como `sons/alertas`) e indique o nome de cada um no campo `sons` do `stream.json`:

```json
"sons": {
  "saidaSeparada": true,
  "ignorar": ["Nightbot"],
  "mensagem": "alertas/mensagem.mp3",
  "follow": "alertas/follow.mp3",
  "sub": "alertas/sub.mp3",
  "raid": "alertas/raid.mp3",
  "bits": "alertas/bits.mp3"
}
```

- `mensagem`, `follow`, `sub`, `raid` e `bits`: o arquivo de cada tipo. Se você tirar a linha de um tipo, ele fica sem som. O `sub` vale também para renovações e presentes de inscrição.
- Volume, liga/desliga de cada tipo e o intervalo entre sons de mensagem ficam na engrenagem ⚙️, na aba **Modo stream**. Se o intervalo estiver no `stream.json` (`intervaloMensagem`), ele só vale como valor inicial.
- `ignorar`: usuários que não tocam som, como bots.
- `saidaSeparada`: faz os alertas saírem por um programa separado do soundboard, o `ps-alertas.exe`, que o servidor cria sozinho. Assim você escolhe uma saída de áudio só para ele em **Configurações > Sistema > Som > Volume do app e preferências do dispositivo**. O programa aparece na lista como **Windows PowerShell**, depois do primeiro som.

Os sons só tocam com o modo stream aberto.
No pop, o botão ▶ de cada tipo toca o som com o volume que está no slider. Se o arquivo daquele tipo não estiver no `stream.json`, a linha aparece como "(sem arquivo)" e o botão fica desativado.

## Bateria e temperatura do celular

O navegador não informa a temperatura, então os dados vêm do **Termux**, que roda um script no celular e envia as informações para o PC.

1. Instale o **Termux** e o **Termux:API** pelo [F-Droid](https://f-droid.org). A versão da Play Store está desatualizada e não funciona junto com o Termux:API.
2. Nas configurações do Android, deixe o Termux e o Termux:API **sem restrições de bateria** e com **início automático** (em celulares Xiaomi isso é necessário).
3. No Termux, rode `pkg install termux-api curl`.
4. Crie o script, trocando `SEU_PIN` pelo PIN do deck e `IP_DO_PC` pelo endereço mostrado no terminal do PC:

```bash
cat > celular.sh <<'EOF'
termux-wake-lock
while true; do
  curl -s -m 5 -X POST -H "x-pin: SEU_PIN" -d "$(termux-battery-status)" http://IP_DO_PC:3000/celular > /dev/null
  sleep 10
done
EOF
```

5. Rode `bash celular.sh` e deixe o Termux aberto.

A bateria aparece no canto superior direito, nas duas telas, e some se o script parar. Se `termux-battery-status` ficar parado, abra o app Termux:API uma vez e confira as permissões do item 2.

## No celular

- Segure um botão e toque em outro lugar para mudar a ordem.
- Deslize para os lados para trocar de página.
- Depois de alguns minutos sem toques (2 por padrão), aparece a tela de descanso. Para sair, toque no botão ✕ no canto superior esquerdo.
- Para a tela não apagar durante o carregamento, ative **Permanecer ativo** nas opções do desenvolvedor.
- Para trocar o fundo, substitua `img/fundo.gif` (ou altere o nome no `index.html`).
- Cliques com menos de 0,6 segundo de intervalo são ignorados, para evitar toques fantasma. Esse tempo se ajusta na engrenagem ⚙️, na aba **Toque**.

### Tela de descanso

A tela de descanso é um carrossel: o relógio com os medidores, os prazos e o player de música. A troca automática só inclui os prazos quando existem e a música quando ela está tocando.

- Deslize para os lados para trocar de slide.
- Deslize para baixo para abrir o player, mesmo com a música pausada. No player, deslize para cima para voltar ao relógio.
- Deslize para cima para abrir os prazos e para baixo para voltar ao relógio. Se a lista tiver mais de 3 itens, deslizar dentro dela rola a lista.
- Depois de 30 segundos sem toque, a troca automática volta a funcionar. Esse tempo, o intervalo entre slides e quais slides entram se ajustam na engrenagem ⚙️.

O player mostra o que o Windows informa como mídia em reprodução e controla a faixa e o volume pelas teclas de mídia. A capa só aparece se o player enviar a imagem ao Windows. O YouTube no Chrome e o Spotify costumam enviar.

### Prazos

1. Copie `prazos.exemplo.json` e dê à cópia o nome `prazos.json`, na pasta do projeto.
2. Edite com as suas entregas:

```json
{ "materia": "Cálculo", "titulo": "Prova 2", "data": "2026-12-20", "adicionado": "2026-12-01", "descricao": "Capítulos 4 a 6" }
```

A `data` usa o formato `ano-mês-dia`. `adicionado` e `descricao` são opcionais. Prazos já vencidos somem da lista. Toque em um prazo para ver os detalhes. O deck atualiza em até 1 minuto, sem reiniciar o servidor. O `prazos.json` fica fora do Git.

## Configurações

A engrenagem ⚙️, ao lado do botão de tela cheia, abre um pop com 4 abas. Deslize para os lados para trocar de aba.

| Aba | O que ajusta |
| --- | --- |
| Soundboard | Volume dos sons |
| Modo stream | Volume e liga/desliga de cada alerta (mensagem, follow, inscrição, raid, bits), intervalo entre sons de mensagem, duração da faixa de alerta, tamanho da letra do chat e o contador de espectadores |
| Tela de descanso | Tempo parado até abrir (0 = nunca), tempo de cada slide, tempo para voltar à troca automática, e se os prazos e a música aparecem |
| Toque | Atraso entre toques e vibração |

Os ajustes são salvos no PC, em `config.local.json`, na pasta do projeto. Para voltar ao padrão, apague esse arquivo e reinicie o servidor.

## Segurança

Use somente em redes confiáveis: a conexão não é criptografada. Não publique o seu `pin.txt` nem o script do Termux com o PIN. O `prazos.json`, o `stream.json` (que guarda a senha do OBS), o `twitch-token.json` (que guarda a autorização da Twitch), o `config.local.json` e o `ps-alertas.exe` já ficam fora do Git.