# PocketDeck

Transforme um celular antigo em um deck para controlar o PC pelo navegador.

## Recursos

- Botões para abrir programas e sites e enviar atalhos
- Barra de volume
- Monitor de CPU, GPU, RAM e relógio

## Requisitos

- Windows 10 ou superior
- [Node.js](https://nodejs.org) (versão LTS)
- Celular e PC na mesma rede Wi-Fi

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

## Criar botões

Cada botão tem um `id` único, um `nome`, um `icone` e **uma** destas ações:

| Campo | Uso | Exemplo |
|---|---|---|
| `abrir` | Programa ou site | `"https://youtube.com"` |
| `teclas` | Atalho simples (`^` Ctrl, `+` Shift, `%` Alt) | `"^+{ESC}"` |
| `atalho` | Códigos das teclas | `[17, 16, 119]` |
| `midia` | Volume e reprodução (173, 174, 175, 179) | `179` |

Para o botão alternar de aparência a cada toque, adicione `nomeAtivo` e `iconeAtivo`. Ele não lê o estado real do programa.

## No celular

- Segure um botão e toque em outro lugar para mudar a ordem.
- Deslize para os lados para trocar de página.
- Para a tela não apagar durante o carregamento, ative **Permanecer ativo** nas opções do desenvolvedor.
- Para trocar o fundo, substitua `img/fundo.gif` (ou altere o nome no `index.html`).

## Segurança

Use somente em redes confiáveis: a conexão não é criptografada. Não publique o seu `pin.txt`.