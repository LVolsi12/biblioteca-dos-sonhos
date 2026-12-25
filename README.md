# Biblioteca dos Sonhos

*Para quem me ensinou a sonhar.*

Aplicação web instalável (PWA) para ouvir histórias narradas. HTML, CSS e JavaScript puros: sem dependências, sem etapa de build, sem servidor próprio, sem rastreamento.

## Antes de publicar: quem poderá ouvir

O site do GitHub Pages é **público**: qualquer pessoa com o endereço pode abrir a página e baixar os áudios. No plano gratuito do GitHub, o repositório também precisa ser público. A página pede aos buscadores que não a listem (`noindex`), mas isso não é proteção por senha. Se as gravações forem íntimas, considere um endereço pouco óbvio ou outra hospedagem estática com acesso restrito.

## Como executar localmente

Abrir `index.html` com dois cliques **não funciona**: o navegador exige um servidor. Com [Node.js](https://nodejs.org) instalado, dentro da pasta do projeto:

```bash
npx http-server -c-1
```

Depois abra `http://localhost:8080`.

> Evite `python3 -m http.server`. Ele não atende requisições parciais (*Range*), então avançar e voltar no áudio falha, e o Safari pode nem tocar.

## Áudios

### Inserir os provisórios

Coloque os MP3 em `audio/volume-01/`, com exatamente estes nomes:

```text
historia-completa.mp3
00-convite.mp3
01-estrada.mp3
02-casa.mp3
03-biblioteca.mp3
04-sonho.mp3
05-repouso.mp3
```

Os que faltarem não quebram nada: ao tocar, aparece “Este áudio ainda não está disponível”. O GitHub diferencia maiúsculas de minúsculas, então `00-Convite.MP3` não será encontrado.

### Substituir pelos definitivos

Troque os arquivos mantendo os nomes. A duração real é lida do próprio arquivo. Não é preciso mudar a versão do cache, porque os áudios nunca são guardados pelo Service Worker. O GitHub Pages pode levar cerca de 10 minutos para servir o arquivo novo.

### Recomendação de exportação

MP3 mono, **taxa constante (CBR)** de 96 ou 128 kbps. Com taxa variável, a duração e o avanço podem ficar imprecisos no iPhone. Trinta minutos a 96 kbps ocupam cerca de 21 MB; o GitHub recusa arquivos acima de 100 MB, e o envio pela página do site aceita até 25 MB por arquivo.

## Catálogo: `data/stories.json`

### Adicionar um volume

1. Coloque os áudios em `audio/volume-02/`.
2. Coloque a capa em `assets/covers/volume-02.svg`.
3. Acrescente um item em `stories`, copiando o formato do Volume I, com `id` novo (`volume-02`) e `volume: 2`.

Nenhum código muda. Sobre a capa: SVG de fundo transparente, na proporção 320 × 190. A ilustração aparece inteira, sem recortes, sobre o azul do cartão.

Campos opcionais:

| Campo | Para que serve |
|---|---|
| `playerArt` (no volume) | Ilustração da tela de reprodução. Sem ela, aparece a capa. |
| `lockScreenCover` (no volume) | PNG quadrado exibido na tela bloqueada, que não aceita SVG. Sem ele, aparece o ícone da biblioteca. |
| `label` (no capítulo) | Texto acima do título no reprodutor. Sem ele, os capítulos são numerados pela ordem: “O convite” é “Capítulo 1”. Exemplo: `"label": "Prólogo"`. |

Não altere um `id` depois de publicado: é ele que liga o progresso salvo à história.

### Atualizar as durações estimadas

Edite `estimatedDuration`, em **segundos** (30 minutos = 1800), no volume, em `fullAudio` e em cada capítulo. A estimativa só aparece até o áudio ser aberto uma vez naquele aparelho; depois vale a duração real. Por isso, com áudios de teste curtos, você verá “menos de 1 minuto”.

## Limpar o progresso de desenvolvimento

O progresso fica em cada aparelho, nunca no projeto. O iPhone do seu pai começará vazio, a menos que você teste nele.

- **No computador:** abra o console do navegador (F12) na página e execute:

  ```js
  localStorage.removeItem('biblioteca-dos-sonhos:progress:v1');
  localStorage.removeItem('biblioteca-dos-sonhos:preferences:v1');
  location.reload();
  ```

  Faça isso com o áudio pausado e fora da tela do reprodutor.
- **No iPhone, aplicativo instalado:** remova o ícone da Tela de Início e instale de novo.
- **No iPhone, Safari:** nos Ajustes do Safari, em Avançado → Dados dos Sites, apague os dados do endereço. Em `github.io`, isso inclui todos os seus projetos no mesmo domínio.

O Safari e o aplicativo instalado têm memórias separadas: o que foi ouvido em um não aparece no outro.

## Publicar mudanças: versão do cache

Ao alterar HTML, CSS, JavaScript, ícones ou manifest, aumente a versão no início de `service-worker.js` (a atual é `v2`):

```js
const VERSION = 'v3';
```

Sem isso, quem já abriu a biblioteca continua vendo a versão antiga. A nova só entra em uso depois que o aplicativo é **fechado por completo e aberto de novo**: ele nunca se recarrega sozinho durante uma história. Mudanças em `stories.json`, capas e áudios dispensam esse passo.

Se criar um arquivo novo de CSS ou JS, inclua-o também na lista `SHELL`.

## Publicar no GitHub Pages

1. Crie um repositório e envie o **conteúdo** desta pasta (o `index.html` deve ficar na raiz).
2. Em **Settings → Pages**, escolha **Deploy from a branch**, ramo `main`, pasta `/ (root)`.
3. Aguarde alguns minutos e abra `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Todos os caminhos são relativos, então o nome do repositório não importa. O arquivo `.nojekyll` faz o GitHub servir os arquivos como estão.

## Instalar no iPhone

1. Abra o endereço no Safari.
2. Toque em Compartilhar. Conforme o layout do Safari, ele pode estar dentro do botão •••.
3. Escolha **Adicionar à Tela de Início**. Se aparecer **Abrir como app web**, deixe ativado.
4. Toque em **Adicionar**.

## Teste em um iPhone real

**Nada desta lista foi testado ainda.** Faça pelo aplicativo instalado, com áudios de alguns minutos:

- [ ] O ícone da porta aparece e o aplicativo abre sem as barras do Safari.
- [ ] Iniciar uma história e bloquear a tela: o som continua por pelo menos 10 minutos.
- [ ] Na tela bloqueada aparecem título, “Lari” e a capa.
- [ ] Pausar e tocar pela tela bloqueada; ao voltar, o botão central mostra o estado certo.
- [ ] Avançar, voltar e arrastar a posição pela tela bloqueada.
- [ ] Trocar para outro aplicativo e voltar.
- [ ] Receber uma ligação durante a história: ela pausa e pode ser retomada.
- [ ] Desconectar o fone ou a caixa Bluetooth.
- [ ] Fechar o aplicativo por completo e reabrir: “Continuar ouvindo” leva à posição certa.
- [ ] Tocar em um ponto da barra de progresso e também arrastar.
- [ ] Deixar chegar ao fim: silêncio, sem iniciar outra faixa.
- [ ] Modo Avião: a biblioteca abre e o áudio mostra a mensagem de conexão.
- [ ] Ajustes → Tela e Brilho → Tamanho do Texto no máximo: tudo legível e utilizável.
- [ ] VoiceOver: percorrer as telas, usar os controles e ajustar a barra deslizando para cima e para baixo. Dar dois toques sobre a barra não deve mudar a posição.

Se a frase “Você pode bloquear a tela enquanto ouve” não se confirmar, remova-a em `js/player-screen.js`.

## Limitações conhecidas

- Os testes automatizados rodaram no Chromium e no WebKitGTK (mesma família de motor do Safari, em Linux), não no Safari de um iPhone.
- Os saltos pela tela bloqueada podem ser de 10 segundos: quem define é o iOS.
- Sem internet a biblioteca abre, mas os áudios não tocam. Isso fica para uma próxima versão.
- No Safari, sem instalar, o iOS pode apagar o progresso após dias sem uso. O aplicativo instalado é mais seguro.

## Tipografia

Toda a interface usa **Alegreya**, hospedada em `assets/fonts/` (licença SIL OFL, incluída). São dois arquivos variáveis, normal e itálico, que cobrem todos os pesos e os acentos do português. Nada é baixado do Google Fonts.

## Ícones

Os PNGs já estão prontos. Se redesenhar `icon.svg` ou `icon-maskable.svg` (versão com margem extra para Android), gere-os de novo com `rsvg-convert`:

```bash
cd assets/icons
rsvg-convert -w 180 -h 180 icon.svg -o apple-touch-icon.png
rsvg-convert -w 192 -h 192 icon.svg -o icon-192.png
rsvg-convert -w 512 -h 512 icon.svg -o icon-512.png
rsvg-convert -w 512 -h 512 icon-maskable.svg -o icon-maskable-512.png
```

## Organização

```text
index.html              estrutura e o único elemento de áudio
manifest.json           dados de instalação
service-worker.js       abertura offline
data/stories.json       catálogo
css/fonts.css           Alegreya
css/tokens.css          cores, letras e medidas
css/base.css            regras gerais
css/components.css      botões, mensagens e barra compacta
css/screens.css         cada tela
js/app.js               início e troca de telas
js/router.js            endereços e botão voltar
js/library.js           catálogo, Biblioteca e História
js/player.js            motor de áudio e tela bloqueada
js/player-screen.js     Reprodutor e barra compacta
js/storage.js           progresso e preferências
js/install.js           instruções de instalação
js/ui.js                ícones e formatação de tempo
assets/illustrations/   Saturno (reprodutor) e fleuron
assets/covers/          capas dos volumes
assets/icons/           porta do cabeçalho (logo.svg) e ícones de instalação
```
