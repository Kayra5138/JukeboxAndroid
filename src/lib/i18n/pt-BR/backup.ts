import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const backup: Strings['backup'] = {
  imported: 'Importado',
  importedBody:
    'Tudo foi importado. O Jukebox precisa reiniciar para mostrar tudo: o que está na tela agora foi lido antes da importação.',
  restart: 'Reiniciar o Jukebox',

  question: 'Importar este backup?',
  /* [when] is a date already written out, so it follows "em": "Feito em 23/09/2026". */
  made: (when, app) =>
    `${when ? `Feito em ${when}` : 'Um backup'}${app ? ` pelo Jukebox ${app}` : ''}.`,
  listens: (count) => `${format.number(count)} ${oneOrMany(count, 'reprodução', 'reproduções')}`,
  tagged: (count) =>
    `${format.number(count)} ${oneOrMany(count, 'música com tags', 'músicas com tags')}`,
  followed: (count) => oneOrMany(count, '1 programa seguido', `${format.number(count)} programas seguidos`),
  withLyrics: (count) =>
    `${format.number(count)} ${oneOrMany(count, 'música com letra', 'músicas com letra')}`,

  songs: (found, total) => {
    if (total === 0) return 'O backup não menciona nenhuma música.';
    const missing = total - found;
    const kept = (one: boolean) =>
      one
        ? 'As reproduções dela são mantidas, mas as tags, a letra e as posições em listas ficam de fora, pois não há música à qual associá-las.'
        : 'As reproduções delas são mantidas, mas as tags, as letras e as posições em listas ficam de fora, pois não há música à qual associá-las.';
    if (total === 1) {
      return found === 1
        ? 'A única música do backup está na sua biblioteca.'
        : `A única música do backup não está neste celular. ${kept(true)}`;
    }
    const here =
      found === 0
        ? `Nenhuma das ${format.number(total)} músicas do backup está na sua biblioteca.`
        : `${format.number(found)} das ${format.number(total)} músicas do backup ${oneOrMany(found, 'está', 'estão')} na sua biblioteca.`;
    if (missing <= 0) return here;
    return missing === 1
      ? `${here} A outra não está neste celular. ${kept(true)}`
      : `${here} As outras ${format.number(missing)} não estão neste celular. ${kept(false)}`;
  },

  importing: 'Importando…',
  merge: 'Mesclar',
  mergeHint: 'Junta ao que já está aqui. Nada é removido deste celular.',
  replace: 'Substituir',
  replaceHint: 'Apaga o que está aqui e usa o backup no lugar. Isso não pode ser desfeito.',

  notABackup: 'Esse arquivo não é um backup do Jukebox.',
  newer: 'Esse backup foi feito por uma versão mais nova do Jukebox. Atualize o app para lê-lo.',
  needsBuildToExport: 'Instale a versão atualizada para Android para exportar.',
  needsBuildToImport: 'Instale a versão atualizada para Android para importar.',

  history: {
    title: 'Importar histórico de reprodução',
    note: 'Suas reproduções do Last.fm, Spotify, Apple Music, YouTube Music ou ListenBrainz, a partir dos arquivos que eles deixam você baixar. Você vê o que foi encontrado e confirma antes de qualquer mudança.',
    question: 'Importar estas reproduções?',
    range: (from, to) => (from === to ? `Todas em ${from}.` : `De ${from} a ${to}.`),
    matched: (matched, total) =>
      `${format.number(matched)} de ${format.number(total)} ${oneOrMany(matched, 'é de uma música', 'são de músicas')} da sua biblioteca. As outras ficam guardadas com os próprios nomes e contam nas suas estatísticas do mesmo jeito.`,
    short: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'reprodução dura', 'reproduções duram')} menos de meio minuto e ${oneOrMany(count, 'fica', 'ficam')} de fora.`,
    already: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'reprodução já está', 'reproduções já estão')} no seu histórico e ${oneOrMany(count, 'fica', 'ficam')} de fora.`,
    nothing: 'Todas as reproduções deles já estão no seu histórico ou são curtas demais para contar.',
    added: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'reprodução adicionada', 'reproduções adicionadas')} ao seu histórico.`,
    notHistory:
      'Isso não é um histórico de reprodução que o Jukebox consiga ler. Escolha os arquivos que o Last.fm, o Spotify, o Apple Music, o YouTube Music ou o ListenBrainz te deram: CSV, JSON ou HTML, ou o zip em que vieram.',
    tooBig: 'Esse arquivo é grande demais para ser lido.',
    youtubeLibraryOnly: 'Essa é a lista de músicas da sua biblioteca do YouTube Music, que não diz quando foram ouvidas. Escolha-a junto com o histórico de exibição do mesmo Takeout.',
    failed: 'Não foi possível importar as reproduções. Nada foi alterado.',
    intro: 'Baixe seu histórico de reprodução de cada app abaixo e escolha os arquivos aqui: todos de uma vez ou um app por vez. Nada muda até você ver o que foi encontrado e confirmar.',
    choose: 'Escolher arquivos',
    open: (place) => `Abrir ${place}`,
    how: {
      spotify: 'Na página de privacidade do Spotify, peça seu histórico de streaming estendido: cada ano de reprodução, ao segundo. Pode levar até 30 dias; os dados da conta chegam antes e cobrem o último ano. O Spotify manda um e-mail quando estiver pronto: baixe o zip e escolha-o aqui como está.',
      youtube: 'No Google Takeout, desmarque tudo e marque só YouTube e YouTube Music. Nos dados, mantenha o histórico e music-library-songs, e nos formatos escolha JSON para o histórico. O Google manda um e-mail quando estiver pronto: baixe o zip e escolha-o aqui como está. O YouTube não diz por quanto tempo uma música tocou; uma pulada em menos de meio minuto se percebe pela seguinte e não conta.',
      apple: 'Na página Dados e privacidade da Apple, peça uma cópia das suas informações dos Serviços de Mídia da Apple. A Apple manda um e-mail quando estiver pronta, em até uma semana: baixe o zip e escolha-o aqui como está.',
      lastfm: 'O Last.fm não tem exportação própria. Um exportador gratuito feito pelos ouvintes, como o do link aqui, grava seus scrobbles num arquivo CSV: escolha esse arquivo aqui.',
      listenbrainz: 'No ListenBrainz, exporte suas reproduções em Configurações › Exportar e escolha o arquivo aqui.',
    },
    topSongs: 'Músicas mais ouvidas',
    topArtists: 'Artistas mais ouvidos',
  },
  missing: {
    title: 'Fora deste celular',
    row: 'Músicas que não estão neste celular',
    rowNote: 'Encontre e baixe as músicas que você ouviu e não estão aqui, as mais ouvidas primeiro.',
    note: 'Músicas que você ouviu em outro app e não estão neste celular, as mais ouvidas primeiro. Marque as que quer encontrar e baixar; nada é baixado até você confirmar.',
    none: 'Todas as músicas do seu histórico de reprodução estão neste celular.',
    showLabel: 'Quantas das mais ouvidas mostrar',
    shown: (count, total) => `As ${format.number(count)} mais ouvidas de ${format.number(total)}.`,
    intoList: 'Colocar numa nova playlist',
    intoListNote: 'Cada música entra na playlist quando chega.',
    listTitle: 'Nome da playlist',
    listName: 'Do meu histórico de reprodução',
    listFrom: (app) => `Do ${app}`,
    chosen: (count) => `${format.number(count)} ${oneOrMany(count, 'escolhida', 'escolhidas')}`,
    fetch: (count) => `Baixar ${format.number(count)}`,
    asked: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'música pedida', 'músicas pedidas')}. Elas chegam em Downloads, e as reproduções vão junto.`,
    refused: 'Não foi possível pedir as músicas.',
  },
};
