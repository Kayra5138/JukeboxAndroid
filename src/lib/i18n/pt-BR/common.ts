import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

/*
  Portuguese tells one from many, and zero counts as many in the app's
  Brazilian usage: "1 faixa", "0 faixas", "2 faixas". `oneOrMany` is exactly
  that rule.
*/
export const common: Strings['common'] = {
  cancel: 'Cancelar',
  /** For a moment after something is taken out, the way to have it back (`ui/undo.ts`). */
  undo: 'Desfazer',
  undone: { reset: 'Redefinido', removedFromList: (title: string) => `Tirada da lista: ${title}`, removedFromQueue: (title: string) => `Tirada da fila: ${title}`, letGo: (title: string) => `Descartada: ${title}` },
  save: 'Salvar',
  done: 'Concluído',
  ok: 'OK',
  typeNumber: 'Digitar um número',
  wholeFrom: (min, max) => `Um número inteiro de ${format.number(min)} a ${format.number(max)}`,
  close: 'Fechar',
  back: 'Voltar',
  /** What a sign at the end of a row that slides is, to a screen reader (`MoreSigns`). */
  scrollBack: 'Rolar para trás',
  scrollOn: 'Rolar para frente',
  delete: 'Excluir',
  remove: 'Remover',
  add: 'Adicionar',
  edit: 'Editar',
  rename: 'Renomear',
  yes: 'Sim',
  no: 'Não',
  tryAgain: 'Tentar de novo',
  retry: 'Tentar de novo',
  import: 'Importar',
  clear: 'Limpar',
  selectAll: 'Selecionar tudo',
  off: 'Desativado',
  saved: 'Salvo.',
  loading: 'Carregando…',

  search: 'Buscar',
  clearSearch: 'Limpar a busca',

  play: 'Tocar',
  pause: 'Pausar',
  nextTrack: 'Próxima faixa',
  previousTrack: 'Faixa anterior',
  shuffle: 'Aleatório',
  playingShuffled: 'Aleatório, tocando em ordem aleatória',
  addToQueue: 'Adicionar à fila',
  moveUp: 'Mover para cima',
  moveDown: 'Mover para baixo',

  unknownArtist: 'Artista desconhecido',
  unknownAlbum: 'Álbum desconhecido',

  tracks: (count) => `${format.number(count)} ${oneOrMany(count, 'faixa', 'faixas')}`,
  songs: (count) => `${format.number(count)} ${oneOrMany(count, 'música', 'músicas')}`,
  albums: (count) => `${format.number(count)} ${oneOrMany(count, 'álbum', 'álbuns')}`,
  artists: (count) => `${format.number(count)} ${oneOrMany(count, 'artista', 'artistas')}`,
  lists: (count) => `${format.number(count)} ${oneOrMany(count, 'lista', 'listas')}`,
  files: (count) => `${format.number(count)} ${oneOrMany(count, 'arquivo', 'arquivos')}`,
  minutes: (count) => `${format.number(count)} min`,
  hours: (count) => `${format.number(count)} h`,

  fileUnreadable: 'Não foi possível ler esse arquivo.',
  shareWith: 'Compartilhar com',
  shareFailed: 'Não foi possível compartilhar.',
  pictureFailed: 'Não foi possível carregar essa imagem.',

  drawFailed: 'Algo deu errado ao exibir esta tela.',

  drawFailedCopy: 'Copiar os detalhes',

  drawFailedCopied: 'Copiado. Envie para quem puder verificar.',

  drawFailedNotCopied: 'Não foi possível copiar.',
};
