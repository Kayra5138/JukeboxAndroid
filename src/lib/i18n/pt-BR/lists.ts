import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "Favoritas", kept: "Favoritas não pode ser apagada. Dá para renomear, esvaziar ou ocultar em Ajustes → Listas." },
  naming: {
    heading: 'Dê um nome à lista',
    placeholder: 'Nome da lista',
    create: 'Criar',
  },

  screen: {
    newList: 'Nova lista',
    fromTag: 'De uma tag',
    empty: 'Nada ainda. Uma lista é uma ordem que você escolheu — a única coisa que as tags não guardam.',
    followingTag: (count, tag) =>
      `${format.number(count)} ${oneOrMany(count, 'faixa', 'faixas')} · segue ${tag}`,
    fromListening: 'Do que você ouve',
    count: (count) => `${format.number(count)} ${oneOrMany(count, 'lista', 'listas')}`,
    more: 'Mais',
    files: 'Arquivos de listas',
    yours: 'Suas listas',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Fixadas',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Nova',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'As listas feitas do que você ouve aparecem conforme você ouve.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Opções da lista',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Buscar listas',
    noMatch: 'Nenhuma lista com esse nome',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'A fila está vazia',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Nova lista',
      list: { label: 'Lista vazia', detail: 'Você adiciona as músicas' },
      smart: { label: 'Lista inteligente', detail: 'Se enche sozinha por regras' },
      tag: { label: 'De uma tag', detail: 'Tudo com uma tag' },
      queue: { label: 'Da fila', detail: 'O que está tocando agora, como lista' },
      importFiles: { label: 'Importar listas…', detail: 'De outros players e serviços' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} escolhidas`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Tocadas', name: 'A–Z', made: 'Recentes', songs: 'Faixas', length: 'Duração', manual: 'Própria' },
      spoken: { played: 'Ordenadas pela última reprodução', name: 'Ordenadas por nome', made: 'Ordenadas pela criação', songs: 'Ordenadas pelo número de faixas', length: 'Ordenadas pela duração', manual: 'Na sua ordem' },
      hint: 'Muda a ordem das suas listas',
    },
    showAll: (count) => `Ver todas (${format.number(count)})`,
    showFewer: 'Ver menos',
    shuffleList: (list) => `Tocar ${list} no aleatório`,
    holdToShuffle: 'Toque e segure para tocar no aleatório',

    tagSheet: {
      heading: 'Criar uma lista a partir de uma tag',
      follows: 'Segue a tag',
      copy: 'Uma cópia',
      followsHint:
        'Sempre tudo o que tiver a tag. Coloque a tag em algo depois e isso aparece aqui; nada nela pode ser reordenado ou removido.',
      copyHint:
        'Pega o que tem a tag agora. Depois, lista e tag seguem caminhos separados, e a lista fica para você organizar.',
      noTags: 'Nenhuma tag ainda. Consulte algumas faixas primeiro.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Selecionar', hint: 'Depois marque outras para juntar, exportar ou apagar' },
    copy: { label: 'Fazer uma cópia', hint: 'Uma lista nova com as mesmas músicas ou as mesmas regras' },
    copyName: (name: string) => `${name} (cópia)`,
    merge: 'Juntar',
    mergeHeading: 'Nome da lista juntada',
    merged: (count: number, name: string) => `${format.number(count)} listas juntadas em ${name}`,
    deleteMany: (count: number) => `Apagar ${format.number(count)} listas?`,
    deleted: (count: number) => `${format.number(count)} listas apagadas`,
  },

  auto: {
    mostPlayed: { name: 'Mais tocadas', hint: 'O que você sempre volta a ouvir' },
    recentlyPlayed: { name: 'Tocadas recentemente', hint: 'O que você ouviu por último' },
    recentlyFound: { name: 'Novas neste mês', hint: 'Ouvidas pela primeira vez desde o início do mês' },
    neverPlayed: { name: 'Nunca tocadas', hint: 'Na sua biblioteca, ainda não ouvidas' },
    forgotten: { name: 'Esquecidas', hint: 'Muito tocadas antes, mas não nos últimos seis meses' },
    skipped: { name: 'Mais puladas', hint: 'O que você sempre pula' },
    thisHour: { name: 'Neste horário', hint: 'O que você ouve nesta hora do dia' },
    morning: { name: 'Manhãs', hint: 'O que você ouve de manhã' },
    evening: { name: 'Noites', hint: 'O que você ouve à noite' },
    night: { name: 'Madrugadas', hint: 'O que você ouve tarde da noite' },
    weekend: { name: 'Fins de semana', hint: 'O que você ouve aos sábados e domingos' },
    recentlyAdded: { name: 'Adicionadas recentemente', hint: 'O mais novo da sua biblioteca' },
    downloaded: { name: 'Baixadas', hint: 'O que veio do YouTube e do Descobrir' },
    lastYearThisMonth: { name: 'Há um ano', hint: 'O que você ouvia neste mês no ano passado' },
    thisYear: { name: 'Este ano', hint: 'As mais tocadas desde janeiro' },
    notLately: { name: 'Não ultimamente', hint: 'Muito tocadas até cerca de um mês atrás' },
    neverSkipped: { name: 'Nunca puladas', hint: 'Ouvidas até o fim toda vez' },
    heardOnce: { name: 'Ouvidas uma vez', hint: 'Tocadas uma vez e não mais' },
    lovedRarely: { name: 'Amadas, pouco tocadas', hint: 'Nos Favoritos, quase nunca postas' },
  },

  picker: {
    heading: (count) =>
      oneOrMany(count, 'Adicionar 1 faixa a', `Adicionar ${format.number(count)} faixas a`),
    noLists: 'Nenhuma lista ainda.',
    newList: 'Nova lista…',
    inIt: (count: number) => (count === 1 ? 'Já está' : 'Todas já estão'),
    someInIt: (count: number, of: number) => `${format.number(count)} de ${format.number(of)} já estão`,
    removed: (count: number, list: string) =>
      oneOrMany(count, `Tirada de ${list}`, `${format.number(count)} músicas tiradas de ${list}`),
    already: (list) => `Já está em ${list}`,
    added: (count, list) =>
      oneOrMany(
        count,
        `1 faixa adicionada a ${list}`,
        `${format.number(count)} faixas adicionadas a ${list}`
      ),
  },

  trackPicker: {
    heading: 'Adicionar faixas',
    search: 'Buscar na biblioteca',
    alreadyHere: 'Já está nesta lista',
    add: (count) => `Adicionar ${format.number(count)} ${oneOrMany(count, 'faixa', 'faixas')}`,
  },

  list: {
    album: 'Álbum',
    artist: 'Artista',
    folder: 'Pasta',
    list: 'Lista',

    everythingTagged: (tag) => `Tudo com a tag ${tag}, como está agora`,
    away: (count) =>
      oneOrMany(
        count,
        'Mais 1 não está na biblioteca agora',
        `Mais ${format.number(count)} não estão na biblioteca agora`
      ),

    addTracks: 'Adicionar faixas',
    cover: 'Capa',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Fixar',
    unpin: 'Desafixar',
    deleteList: 'Excluir lista',

    albums: 'Álbuns',
    tracks: 'Faixas',
    opensAlbum: 'Abre o álbum',

    empty: {
      editable: 'Nada aqui ainda. Adicione faixas acima ou mande-as para cá a partir da biblioteca.',
      tag: 'Nada tem essa tag ainda. Adicione-a a algumas faixas e elas aparecerão aqui.',
      album: 'Esse álbum não está mais na biblioteca.',
      artist: 'Não há mais nada na biblioteca creditado a esse artista.',
      folder: 'Não há mais nada nessa pasta.',
      auto: 'Nada se encaixa ainda. Ouça algumas coisas primeiro.',
    },

    mightBelong: 'Talvez caiba aqui',
    mightBelongHint:
      'Com base nas tags em que a lista já se apoia, com peso maior para uma tag rara do que para uma que metade da biblioteca tem.',

    choosePicture: 'Escolher uma imagem…',
    firstFour: 'Usar as quatro primeiras',

    renameHeading: 'Renomear a lista',
    deleteQuestion: (name) => `Excluir “${name}”?`,
    deleteHint: 'A lista é excluída. As faixas continuam no celular.',
  },

  files: {
    importFiles: 'Importar listas M3U…',
    exportAll: 'Exportar todas as listas…',
    export: 'Exportar…',
    untitled: 'Lista importada',
    liked: 'Músicas Curtidas',
    reading: 'Lendo as listas…',

    choose: {
      heading: 'Quais playlists?',
      hint: 'As marcadas entram como listas. As que não têm nenhuma música na biblioteca ficam desmarcadas.',
      found: (found, total) => `${format.number(found)} de ${format.number(total)} na biblioteca`,
      all: 'Todas',
      none: 'Nenhuma',
      bring: (count) => oneOrMany(count, 'Importar 1 playlist', `Importar ${format.number(count)} playlists`),
    },
    conflict: {
      heading: (name) => `Já existe uma lista chamada “${name}”`,
      hint: 'O arquivo pode tomar o lugar dela, mantendo a capa, ou entrar como uma lista separada.',
      replace: 'Substituir',
      keepBoth: (name) => `Adicionar como “${name}”`,
      skip: 'Pular este arquivo',
    },

    result: {
      heading: 'Importado',
      imported: (name, found, total) =>
        `Lista ${name} importada: ${format.number(found)} de ${format.number(total)} ${oneOrMany(found, 'encontrada', 'encontradas')}`,
      repeated: (count) =>
        oneOrMany(
          count,
          'Uma faixa aparecia duas vezes no arquivo; na lista, ela entra uma vez só.',
          `${format.number(count)} faixas apareciam mais de uma vez no arquivo; na lista, cada uma entra uma vez só.`
        ),
      showMissing: (count) => oneOrMany(count, 'Ver a faixa não encontrada', `Ver as ${format.number(count)} não encontradas`),
      hideMissing: 'Ocultar',
      reasons: {
        notFound: 'Nada na biblioteca corresponde',
        ambiguous: 'Mais de uma faixa corresponde',
        web: 'Um endereço da web, não um arquivo',
      },
      tooBig: (file) => `${file} é grande demais para ser uma lista.`,
      unreadable: (file) => `Não foi possível ler ${file} como lista.`,
      empty: (file) => `${file} está vazio.`,
      skipped: (file) => `${file} foi pulado.`,
      encoding: (encoding) => `Lido como ${encoding}`,
      open: 'Abrir',
    },

    exportSheet: {
      heading: 'Exportar como lista M3U',
      headingAll: 'Exportar todas as listas',
      phone: 'Caminhos do celular',
      phoneHint:
        'Caminhos completos como /storage/emulated/0/Music/…, que os outros players deste celular entendem onde quer que o arquivo esteja.',
      library: 'A partir da pasta da biblioteca',
      libraryHint:
        'Caminhos que começam dentro da pasta da biblioteca, para um computador com as mesmas músicas. Coloque o arquivo no topo dessa pasta.',
      save: 'Salvar…',
      chooseFolder: 'Escolher uma pasta…',
      allHint:
        'Um arquivo .m3u8 para cada uma das suas listas, na pasta que você escolher. Um arquivo com o mesmo nome que já esteja lá é substituído.',
    },

    saved: (name) => `Lista ${name} salva como M3U`,
    savedAll: (count, folder) =>
      oneOrMany(count, `1 lista salva em ${folder}`, `${format.number(count)} listas salvas em ${folder}`),
    notSaved: (names) => `Falha ao salvar: ${names}`,
    leftOut: (count) =>
      oneOrMany(
        count,
        '1 faixa ficou de fora: ela não está na pasta da biblioteca agora.',
        `${format.number(count)} faixas ficaram de fora: elas não estão na pasta da biblioteca agora.`
      ),
    failed: (reason) => `Não deu certo: ${reason}`,
  },
};
