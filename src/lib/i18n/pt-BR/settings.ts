import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const settings: Strings['settings'] = {
  lastBuilt: (when) => `Compilado em: ${when}`,
  lastBuiltUnknown: 'Compilado em: disponível depois de instalar o novo APK',

  sections: {
    sound: 'Som',
    player: 'Player',
    miniPlayer: 'Miniplayer',
    tapes: 'Fitas',
    library: 'Biblioteca',
    downloads: 'Downloads e Descobrir',
    data: 'Seus dados',
    views: 'Modos da biblioteca',
    experimental: 'Experimental',
    credits: 'Créditos',
    layout: 'Layout da tela',
    rows: 'Listas e linhas',
    motion: 'Movimento e vibração',
    queue: 'O que toca depois',
    lists: 'Listas',
    storage: 'Armazenamento',
    about: 'Sobre',
  },
  /** The headings the categories stand under on the tab: Language stands alone over them, Library is the category's own name. */
  groups: { look: 'Aparência', listening: 'Ouvir', other: 'Outros' },
  /** A row that stands for a setting whose own place is another page, to a screen reader: what it opens. */
  elsewhere: (where: string) => `Abre ${where}, onde isso é ajustado.`,
  /** The heading over the library's tools for putting it in order, under its settings. */
  tidy: 'Organizar',
  /** On the Player page, the way to a tape's own jump buttons, which are set with the tapes. */
  tapeJumps: 'Saltos de uma fita',
  /** About: which build this is. */
  version: 'Versão',
  /** Settings › Credits: what the app carries that others made, and where from (`about/credits.ts`). */
  credits: {
    note: 'Feito por outros e incluído no app, com a origem. Uma linha abre a página.',
    uses: { aero: 'Fundo do Aero', sundown: 'Fundo do Sundown', dorfic: 'Fundo do DORFic', frost: 'Fundo de Fosco', night: 'Fundo de Noite', rain: 'Fundo do Vidro de chuva', abyss: 'Fundo de Profundo', grove: 'Fundo de Floresta', amber: 'Fundo do Âmbar', obsidian: 'Fundo da Obsidiana', sakura: 'Fundo de Sakura', seaglass: 'Fundo de Aqua', citrus: 'Fundo de Cítricos', recapType: 'Fonte da retrospectiva' },
    /** How each is licensed, beside its name: CC0 as it is called everywhere, a permission in words. */
    licences: { CC0: 'CC0', OFL: 'SIL OFL 1.1', permission: 'Com permissão' },
    edited: 'editado aqui',
    /** Where a photograph a friend gave the app is from, its maker not named. */
    friend: 'A foto de um amigo',
  },
  categories: {
    waiting: (count) => `${format.number(count)} para decidir`,
  },

  /** Finding a setting by a word it is shown with, on any page however far in: the field over Settings and its page. */
  /** Settings → Lists and rows: whether the bar to take hold of beside a long list is there always, while it moves, or never. */
  scrollBar: { title: 'Barra de rolagem', note: 'A barra ao lado de uma lista longa, para segurar e ir longe de uma vez.', always: 'Sempre', moving: 'Ao rolar', never: 'Nunca' },
  /** Settings → Library: whether a list's page says what else might belong in it. */
  listSuggestions: { title: 'Sugestões sob uma lista', note: 'Sob as músicas de uma lista, outras da biblioteca que podem combinar, pelas tags em que a lista se apoia.' },
  /** Settings → Lists and rows: whether a song taken out can be had back for a moment after. */
  undoOffers: { title: 'Desfazer depois de tirar', note: 'Por alguns segundos depois que uma música é tirada de uma lista, descartada no player ou recusada no Descobrir, um botão para trazê-la de volta.' },
  search: {
    open: 'Buscar nos ajustes',
    title: 'Buscar nos ajustes',
    placeholder: 'Uma palavra de qualquer ajuste',
    none: (query: string) => `Nenhum ajuste contém “${query}”.`,
  },
  language: {
    title: 'Idioma',
    note: 'O idioma do app. Ele não segue o do celular.',
  },
  theme: {
    /** The card a theme of glass is first chosen under while the decoration is held still, under the setting's name. */
    stillGlass: 'Está ativado, então o vidro deste tema é desenhado sem desfoque, sob uma película mais densa que mantém o texto fácil de ler. Pode ser desativado em Ajustes › Movimento e vibração.',
    title: 'Tema',
    open: 'Cores, vidro ou um tema seu.',
    note: 'O tema Sistema segue o modo claro ou escuro do celular.',
    pair: {
      light: 'No modo claro',
      dark: 'No modo escuro',
      note: 'Os dois temas entre os quais o tema Sistema alterna, como o celular.',
    },
    corners: {
      title: 'Cantos',
      note: 'O arredondamento de cartões, botões e barras. As capas têm um ajuste próprio abaixo; botões e imagens redondos continuam redondos.',
      steps: { sharp: 'Retos', slight: 'Suaves', normal: 'Normais', round: 'Redondos', rounder: 'Muito redondos', roundest: 'Ainda mais redondos', fullest: 'Redondíssimos' },
    },
    /** The covers' own corners, a step of the same seven, apart from everything else's (28 Nov). */
    coverCorners: {
      title: 'Cantos das capas',
      note: 'O arredondamento das capas e outras imagens do que toca, separado de cartões e botões.',
    },
    /** The shelves of themes on the page of the theme, folded to the one in use or shown whole. */
    shelves: { hide: 'Mostrar só o tema em uso', show: 'Mostrar todos os temas' },
    /** Following the phone's light and dark: a switch under the shelves, and which side a tapped theme is for. */
    follow: {
      title: 'Seguir o modo claro ou escuro do celular',
      note: 'Escolha um lado e toque num tema para ele.',
      side: { light: 'Para o claro', dark: 'Para o escuro' },
      /** Under the switch where a side is the other way up: said, not stopped (28 Nov, Kayra). */
      crossed: 'Um tema escuro de dia ou claro à noite: ninguém te impede, só estamos avisando.',
      /** What a screen reader says of a theme on a side. */
      used: { light: 'No modo claro', dark: 'No modo escuro' },
    },
    /** The pencil on the Custom theme's tile, to a screen reader. */
    edit: 'Editar o tema personalizado',
    plainGlass: { title: 'Fundo de vidro simples', note: 'Os temas de vidro mostram um degradê suave nas suas cores em vez de uma foto ou do céu da capa.' },
    /** The setting that draws a theme at random each time the app is opened. */
    shuffle: {
      title: 'Um tema diferente a cada vez',
      note: 'Sempre que o app abre, um tema aleatório entre os que você marcar.',
      tick: 'Marcar temas',
      done: 'Pronto',
      all: 'Todos',
      none: 'Nenhum',
      now: 'Trocar agora',
      split: (light: number, dark: number) => `${light} claros · ${dark} escuros`,
      empty: 'Marque pelo menos um tema para isto fazer algo.',
    },
  },
  customTheme: {
    open: 'Cores do tema personalizado',
    openNote: 'Escolha um fundo e uma cor de destaque para o tema Personalizado. O resto é calculado a partir deles.',
    preview: 'Prévia',
    background: 'Fundo',
    accent: 'Destaque',
    surface: 'Cartões',
    automatic: 'Automático',
    automaticNote: 'Calculado a partir do fundo',
    presets: 'Cores sugeridas',
    hue: 'Matiz',
    saturation: 'Saturação',
    lightness: 'Luminosidade',
    degrees: (value) => `${value}°`,
    hex: 'Código da cor',
    nudged: (colour) => `Mostrada como ${colour}, para que tudo em cima dela fique legível.`,
    note:
      'As cores do texto são calculadas a partir destas, para que ele sempre possa ser lido. Pelo mesmo motivo, uma cor que você escolher pode ficar um pouco mais clara ou mais escura.',
    use: 'Usar este tema',
    reset: 'Redefinir',
    sample: {
      title: 'Título da música',
      line: 'Artista · Álbum',
      chip: 'Aleatório',
      button: 'Tocar',
    },
  },

  tags: { note: 'Informações das faixas e capas dos álbuns' },
  favoritesShown: { title: "Favoritas", note: "Uma lista que está sempre lá, as mais novas no topo, enchida por um coração no player e por Adicionar às Favoritas no menu de uma música. Desligada, os três somem e o conteúdo espera." },
  listButton: {
    title: 'Botão de adicionar à lista',
    note:
      'Um botão no player que adiciona a música que está tocando a uma das suas listas, sem passar pelo menu dela.',
  },
  autoplaySizes: { title: 'Músicas parecidas por vez', library: 'Da sua biblioteca', fresh: 'Novas do Discover', note: 'Quantas são adicionadas cada vez que a fila é completada, para “Continuar com músicas parecidas” e para uma música tocada com parecidas. Cada música nova é um download. Misto usa três quartos de cada.' },
  tap: {
    title: 'Ao tocar numa música',
    note: 'O que toca depois de uma música que você toca em Tracks ou nos resultados da busca.',
    sheetNote: 'Play e Shuffle acima de um álbum ou lista, Shuffle all e Discover não mudam com isso. O menu de cada música tem “Tocar com músicas parecidas” e “Tocar só esta” para uma vez.',
    list: { label: 'O resto da lista', note: 'As músicas seguintes, na ordem mostrada.' },
    shuffled: { label: 'O resto da lista, embaralhado', note: 'Esta primeiro, depois as outras da lista em ordem aleatória.' },
    similar: { label: 'Músicas parecidas', note: 'Esta, depois um grupo de músicas parecidas da sua biblioteca ou do Discover, como você escolher. Depois delas, a fila segue como diz “Continuar com músicas parecidas”.' },
    only: { label: 'Só essa música', note: 'Nada depois, a não ser que “Continuar com músicas parecidas” adicione.' },
    source: { title: 'Músicas parecidas de', note: 'De onde vêm as primeiras músicas depois de uma que você toca. Depois delas, vale “Continuar com músicas parecidas”.' },
    everywhere: { title: 'Também em álbuns e listas', note: 'Também ao tocar numa música na página de um álbum, lista, artista ou pasta. Desligado, eles tocam na própria ordem.' },
  },
  autoplay: {
    title: 'Continuar com músicas parecidas',
    note: 'Quando a fila está para acabar, músicas parecidas com as que você estava ouvindo são adicionadas no fim.',
    sheetNote: 'Elas entram algumas músicas antes do fim, então tocam como o resto da fila, mesmo com a tela bloqueada. Nunca com a repetição ligada.',
    off: {
      label: 'Desativado',
      note: 'Nada é adicionado. A música para no fim da fila.',
    },
    library: {
      label: 'Da sua biblioteca',
      note: 'Escolhidas por tags, artistas e pelo que você costuma ouvir junto. Funciona sem internet.',
    },
    fresh: {
      label: 'Músicas novas',
      note: 'Músicas que você ainda não tem, encontradas pelo Descobrir. Usa a internet e baixa do YouTube como o Descobrir, seguindo o ajuste de Wi-Fi dele.',
    },
    mixed: {
      label: 'Misturado',
      note: 'Duas da sua biblioteca, depois uma nova. As novas usam a internet e os downloads do YouTube como o Descobrir, seguindo o ajuste de Wi-Fi dele.',
    },
  },
  downloads: {
    listen: { title: 'Músicas ouvidas e não guardadas', note: 'Apagadas tantos dias depois de baixadas, a menos que você as guarde: com o coração, numa lista ou pelo menu.', days: (days) => oneOrMany(days, '1 dia', `${format.number(days)} dias`)  },
    note: 'O que está sendo baixado, o que está aguardando e o que já terminou.',
    button: {
      title: 'Botão flutuante de downloads',
      note: 'Um botão redondo sobre o app enquanto algo está sendo baixado, e por alguns minutos depois. Toque nele para ver o andamento.',
    },
    check: {
      title: 'Procurar downloader do YouTube mais novo',
      note: 'No máximo uma vez por dia, e só quando você abre Downloads ou baixa algo, o Jukebox pergunta ao GitHub qual é o yt-dlp mais recente. Nada sobre você ou sua biblioteca é enviado, e nada é baixado até você mandar.',
    },
  },
  discover: { note: 'O tamanho da lista, a frequência com que ela é refeita e o que foi dispensado.' },
  /** What stands where the cover is in the player: Settings → Player. See `ui/coverLook.ts`. */
  /** Settings → Player: the row that opens how the player looks. */
  playerLook: { title: 'Aparência do player', open: 'O que aparece no lugar da capa e o que se mexe com a música.' },
  coverLook: {
    songs: 'Músicas',
    tapes: 'Fitas',
    cover: 'Capa',
    record: 'Disco',
    cassette: 'Fita cassete',
    note: 'O que aparece no player no lugar da capa. Um disco gira enquanto toca; uma fita passa de um carretel para o outro conforme a parte avança. Com “Parar as animações decorativas”, os dois ficam parados.',
    tonearm: 'Braço',
    tonearmNote: 'Um braço sobre o disco; a agulha vai da borda até o rótulo conforme a música avança.',
    motion: 'Com a música',
    none: 'Nada',
    spectrum: 'Espectro',
    ripple: 'Ondas',
    breathe: 'Respiração',
    scope: 'Osciloscópio',
    motionNote: 'O que se mexe com a música em volta, junto com o que você ouve, também no fone. Só enquanto toca e o player está aberto.',
    punch: 'Batida',
    spectrogram: 'Espectrograma',
    sparks: 'Faíscas',
    aurora: 'Aurora',
    notes: {
      spectrum: 'Barras de quão alto está cada tom; raios em volta de um disco.',
      ripple: 'Anéis que saem da borda a cada batida.',
      breathe: 'Cresce um pouco com a música, com um brilho atrás.',
      punch: 'Cresce um pouco a cada batida e volta ao lugar.',
      scope: 'A linha do próprio som.',
      spectrogram: 'Os últimos segundos de cada tom, passando.',
      sparks: 'Faíscas lançadas da borda a cada batida, pelo player todo.',
      aurora: 'Nuvens com as cores da capa atrás de todo o player, cada uma crescendo com uma parte do som.',
    },
  },
  liveTabs: { title: 'Mostrar abas ao deslizar', note: 'Abre a aba ou opção onde o dedo chega, após uma pausa curta ou na hora. Exige muito mais do celular.', ways: { off: 'Desativado', pause: 'Após uma pausa', live: 'Na hora' } },
  still: {
    title: 'Parar as animações decorativas',
    note: 'Menos animações, sem desfoque nem efeitos de vidro, para celulares que travam.',
  },
  scriptNames: { title: 'Nomes em outras escritas', latin: 'Letras latinas', original: 'Original', note: 'Quando uma busca encontrou o nome de uma música em letras latinas e na sua própria escrita (japonês, chinês, coreano), qual a biblioteca mostra. Músicas buscadas antes se completam quando buscadas de novo.' },
  haptics: {
    title: "Vibração",
    mode: "Vibrar",
    modes: { off: "Não", essential: "O essencial", balanced: "Equilibrado", all: "Tudo", custom: "Personalizado" },
    modeNotes: {
      off: "O app não vibra nunca.",
      essential: "Só onde mais diz: um toque longo, se algo funcionou ou não, e o jogo.",
      balanced: "Como o app vem: toques longos, interruptores e escolhas, resultados, botões do player e o jogo; não as paradas de um controle deslizante nem a abertura de menus.",
      all: "Tudo: toques longos e arrastos, interruptores e escolhas, paradas de um controle deslizante, resultados, botões do player, abertura de menus e cartões, e o jogo.",
      custom: "Escolha abaixo quais momentos vibram.",
    },
    strength: "Intensidade",
    strengthNote: "Sentida ao soltar. 100% é o recomendado; acima disso os mesmos toques ficam mais fortes, até o mais forte em 200%. Celulares cujo motor não pode ser ajustado mantêm a própria intensidade.",
    /** Beside the strength where it is the one the app comes with and suggests. */
    recommended: "recomendado",
    groupsHeading: "O que vibra",
    groups: {
      holds: { title: "Segurar e arrastar", note: "Um toque longo, uma linha erguida para mover, o dedo pelas caixas." },
      choices: { title: "Chaves e escolhas", note: "Chaves, as abas de uma escolha, uma opção escolhida." },
      notches: { title: "Paradas e passos", note: "Velocidade normal, 0 dB, o meio de um controle, as colunas de um gráfico." },
      results: { title: "Resultados", note: "O que você pediu funcionou ou não: encontrado, gravado, adicionado, importado." },
      player: { title: "Botões do player", note: "Tocar, pular, repetir, o coração, tocar numa linha da letra." },
      menus: { title: "Menus e cartões", note: "Um menu ou cartão abrindo. Só em Tudo." },
      fun: { title: "Jogo e diversão", note: "As teclas do Piano Tiles, e mais." },
    },
    phone: "Se a resposta tátil estiver desligada nas configurações do celular, o app também não vibra.",
  },
  moreButton: {
    title: 'Três pontos em cada linha',
    note:
      'No fim de cada linha de faixas e álbuns, abrem o mesmo menu que um toque longo. Tocar e segurar uma linha também funciona sem eles.',
  },
  removeButton: {
    queue: 'Cruz em cada linha da fila',
    lists: 'Cruz em cada linha de uma lista',
    note: 'Tira uma música com um toque. Sem ela, deslize a linha para a esquerda ou use o menu dela.',
  },
  miniPlayer: {
    shows: 'O que ela mostra',
    progress: {
      title: 'Progresso',
      none: 'Nenhum',
      line: 'Linha',
      fill: 'Preenchimento',
      note: 'Em que ponto a música está: uma linha fina na borda de baixo ou a barra inteira se enchendo conforme a música avança.',
    },
    line: {
      title: 'Abaixo do nome',
      artist: 'Artista',
      album: 'Álbum',
      both: 'Artista e álbum',
      left: 'Tempo restante',
      next: 'A seguir',
      note: 'O que a segunda linha diz.',
    },
    cover: {
      title: 'Capa',
      square: 'Quadrada',
      round: 'Redonda',
      record: 'Disco',
      note: 'O disco gira enquanto a música toca.',
    },
    buttons: {
      title: 'Botões',
      aside: 'Até quatro, na ordem em que aparecem aqui.',
      names: {
        previous: 'Anterior',
        playPause: 'Tocar e pausar',
        next: 'Próxima',
        back: 'Voltar',
        forward: 'Avançar',
        heart: 'Favorito',
        shuffle: 'Aleatório',
        repeat: 'Repetir',
      },
    },
    handling: 'Toque',
    swipe: {
      title: 'Ao deslizar',
      none: 'Nada',
      track: 'Outra música',
      seek: 'Avançar ou voltar',
      volume: 'Volume',
      note: 'Puxada para o lado: a música anterior ou a próxima; o ponto da música onde o dedo está na barra, a borda esquerda o início e a direita o fim; ou mais alto e mais baixo.',
    },
    hold: {
      title: 'Manter pressionado abre',
      none: 'Nada',
      menu: 'O menu da música',
      queue: 'A fila',
      lyrics: 'A letra',
      note: 'O que um toque longo na música faz.',
    },
    look: 'Aparência',
    floating: {
      title: 'Flutuante',
      note: 'Arredondada e afastada das bordas, em vez de ocupar toda a largura.',
    },
    tint: {
      title: 'Cor da capa',
      note: 'Tingida com a cor da capa do que está tocando.',
    },
    leftHanded: {
      title: 'Canhoto',
      note: 'Os botões à esquerda e a música à direita.',
    },
  },
  tabs: {
    title: 'Abas',
    notes: {
      library: 'Suas faixas, álbuns, artistas, fitas e pastas.',
      lists: 'Suas playlists, listas inteligentes e favoritos.',
      search: 'Descobrir e baixar do YouTube. Se você ocultar esta aba, os dois somem junto com ela.',
      stats: 'O que você ouviu e seus relatórios de audição.',
      settings: 'Como o app aparece, soa e se comporta.',
    },
    aside: 'Biblioteca e Ajustes estão sempre lá.',
    names: 'Nomes sob os ícones',
    namesNote: 'Desligado, a barra mostra só os ícones e fica um pouco mais baixa. Na horizontal é sempre assim.',
    /** The one switch for all the bars, and the row each bar's own fold out of (`ui/floatingBars.ts`). */
    floatingBars: 'Barras flutuantes',
    floatingBarsNote: 'A barra superior, a barra de abas e o miniplayer ficam afastados das bordas em painéis de vidro, em vez de ocupar toda a largura.',
    /** The bar along the top of every tab going out of the way as a list is scrolled down (`ui/topHide.ts`). */
    autoHide: 'Ocultar a barra superior ao rolar',
    autoHideNote: 'Sai do caminho quando uma lista é rolada para baixo e volta no primeiro movimento para cima.',
    floatingApart: 'Cada barra separadamente',
    floatingApartNote: 'Um botão para a barra superior, a barra de abas e o miniplayer, e como se juntam. Na horizontal, flutuam todas juntas: se uma flutua, todas flutuam.',
    floating: 'Barra de abas flutuante',
    floatingNote: 'Uma cápsula afastada das bordas, em vez de uma faixa de largura total. Com o miniplayer flutuante, os dois formam um só painel de vidro.',
    topFloating: 'Barra superior flutuante',
    topFloatingNote: 'Os controles no topo de cada aba ficam sobre um só painel de vidro afastado das bordas, em vez de uma barra de largura total.',
    miniFloating: 'Miniplayer flutuante',
    miniFloatingNote: 'Arredondado e afastado das bordas, em vez de ocupar toda a largura.',
    miniLocked: 'Flutua enquanto a barra de abas flutua: os dois são um só painel.',
        topMerged: 'Um painel em cima',
    topMergedNote: 'As abas, a busca e o que vem abaixo num só painel de vidro. Desligado, as abas ficam num painel próprio. Só com a barra superior flutuante.',
    bottomMerged: 'Um painel embaixo',
    bottomMergedNote: 'A barra de abas e o miniplayer num só painel de vidro. Desligado, cada um é uma cápsula. Só com a barra de abas flutuante.',
  },

  views: {
    notes: {
      tracks: 'Todas as músicas, uma por linha.',
      albums: 'Álbuns, montados a partir do que as tags dizem.',
      artists: 'Todos a quem alguma música é creditada. Uma música de dois artistas aparece com os dois.',
      folders: 'As pastas onde os arquivos estão, dentro da pasta da biblioteca.',
      tapes: 'Audiolivros, podcasts e gravações longas da pasta Tapes da biblioteca, que continuam de onde você parou.',
    },
    onlyHint: 'O único modo ativado, por isso continua ativado',
    toggleHint: 'Mostra ou oculta este modo na biblioteca',
    asideOne: 'Com um modo ativado, a biblioteca o mostra sem seletor. Um sempre fica ativado.',
    asideMany: 'O seletor da biblioteca oferece os modos ativados. Um sempre fica ativado.',
  },

  sameSong: {
    note: (count) =>
      oneOrMany(
        count,
        'Um arquivo que parece ser uma música que você já tinha em outro arquivo. O histórico dele fica separado até você decidir.',
        `${format.number(count)} arquivos que parecem ser músicas que você já tinha em outros arquivos. O histórico deles fica separado até você decidir.`
      ),
  },
  exportAll: {
    title: 'Exportar tudo',
    note:
      'Seu histórico de reprodução, listas, tags, letras e ajustes, os podcasts que você segue e onde parou em cada fita com o que marcou, em um arquivo salvo onde você escolher. Não inclui as músicas.',
    failed: 'Não foi possível salvar o backup.',
  },
  autoBackup: {
    title: 'Backup automático',
    off: 'O mesmo arquivo de "Exportar tudo", salvo sozinho todo dia ou toda semana numa pasta que você escolher.',
    folder: 'Pasta',
    folderUnnamed: 'Pasta escolhida',
    chooseOther: 'Escolher outra pasta',
    lost: 'O Jukebox não consegue mais acessar esta pasta: ela foi movida ou apagada, ou a permissão foi retirada. Escolha a pasta de novo para continuar os backups.',
    chooseAgain: 'Escolher a pasta de novo',
    every: 'Frequência',
    daily: 'Todo dia',
    weekly: 'Toda semana',
    keep: 'Backups mantidos',
    keepNote: (count) =>
      oneOrMany(
        count,
        'Só o mais recente fica na pasta e os mais antigos são apagados. Nada mais na pasta é mexido.',
        `Os ${format.number(count)} mais recentes ficam na pasta e os mais antigos são apagados. Nada mais na pasta é mexido.`
      ),
    last: (when) => `Último backup: ${when}.`,
    never: 'Nenhum backup feito ainda.',
    failed: 'Não foi possível fazer o último backup. Ele será tentado de novo na próxima vez.',
    now: 'Fazer backup agora',
    made: 'Backup feito.',
  },
  importBackup: {
    title: 'Importar',
    note: 'Traga um backup. Você vê o que há nele e confirma antes de qualquer mudança.',
    failed: 'A importação falhou.',
    refused: (reason) => `${reason} Nada foi alterado neste celular.`,
  },

  equalizer: { note: 'Bandas, graves, surround e loudness' },
  effects: { note: 'Largura, crossfeed, rotação e nível' },
  /** The tape settings, apart from the music's: see `app/settings-tapes.tsx`. */
  tapes: {
    smartRewind: {
      title: 'Retrocesso inteligente',
      note: 'Uma fita tocada de novo depois de um tempo começa um pouco antes de onde parou, mais para trás quanto mais tempo passou: três segundos após uma pausa curta, meio minuto após um dia. Desligado, continua exatamente de onde parou.',
    },
    skipSilence: { title: 'Pular silêncios', note: 'As pausas no que é dito são puladas e a fita fica um pouco mais curta. A música nunca é tocada.' },
    voiceClarity: { title: 'Voz mais clara', note: 'O ronco sob a voz é reduzido e a parte que distingue as palavras é levemente realçada, por cima do seu equalizador. Só enquanto toca uma fita.' },
    skipSponsors: { title: 'Pular patrocínios', note: 'Nas fitas do YouTube, as partes marcadas pelos ouvintes do SponsorBlock (mensagem de patrocinador, autopromoção, pedido para se inscrever) são puladas.' },
    back: 'Voltar',
    forward: 'Avançar',
    jumpNote: 'Quanto os dois botões ao lado do play pulam numa fita, em segundos. A música tem o seu próprio, em Player.',
    podcasts: 'Podcasts',
    deletePlayed: {
      title: 'Apagar episódios ouvidos',
      off: 'Os episódios dos podcasts que você segue ficam no telefone depois de ouvidos.',
      after: (days) => oneOrMany(days, 'Um episódio de um podcast que você segue é apagado um dia depois de ouvido até o fim, se o app o baixou. Um com marcas fica.', `Um episódio de um podcast que você segue é apagado ${format.number(days)} dias depois de ouvido até o fim, se o app o baixou. Um com marcas fica.`),
    },
    /** The podcasts followed, as an OPML file: see `podcasts/opml.ts`. */
    opml: {
      heading: 'Levar seus podcasts',
      export: 'Salvar os podcasts que você segue',
      exportNote: 'Como arquivo OPML, que outros apps de podcast conseguem ler.',
      import: 'Seguir podcasts de um arquivo',
      importNote: 'Um arquivo OPML de outro app de podcast. Os programas são seguidos sem baixar nada sozinhos; ative isso para cada um na tela dele.',
      importing: (done, total) => `Lendo ${format.number(done)} de ${format.number(total)}…`,
      imported: (followed, already, failed) => [oneOrMany(followed, '1 podcast seguido.', `${format.number(followed)} podcasts seguidos.`), already > 0 ? `${format.number(already)} já eram seguidos.` : '', failed > 0 ? `${format.number(failed)} não puderam ser lidos.` : ''].filter(Boolean).join(' '),
      nothing: 'Esse arquivo não tem podcasts.',
      failed: 'Não foi possível ler nem gravar o arquivo.',
      none: 'Você ainda não segue nenhum podcast.',
      saved: (count) => oneOrMany(count, '1 podcast salvo.', `${format.number(count)} podcasts salvos.`),
    },
  },
  jump: {
    title: 'Saltos de',
    note: 'Quanto os dois botões ao lado do play avançam ou voltam na faixa, em segundos.',
  },
  crossfade: { note: 'Como uma faixa dá lugar à próxima' },
  loudness: {
    title: 'Uniformizar o volume',
    note:
      'Faixas baixas ficam mais altas, e as altas, mais baixas. Um álbum tocado em ordem mantém as próprias partes baixas e altas.',
  },
  lyricsLanguage: {
    title: 'Traduzir letras para',
    note:
      'As letras são traduzidas no celular. Qualquer idioma além do inglês passa pelo inglês e baixa um segundo modelo na primeira vez.',
  },
};
