import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'Aparar',
  start: 'Início',
  end: 'Fim',
  startEarlier: 'Começar um pouco antes',
  startLater: 'Começar um pouco depois',
  endEarlier: 'Terminar um pouco antes',
  endLater: 'Terminar um pouco depois',
  startHere: 'Começar aqui',
  endHere: 'Terminar aqui',
  play: 'Tocar',
  stop: 'Parar',
  how: 'Segure uma ponta e mova: você ouve enquanto move. Toque na música para ouvir a partir dali.',
  findSilence: 'Encontrar o silêncio',
  noSilence: 'Não há silêncio para tirar em nenhuma das pontas.',
  reset: 'Redefinir',
  plays: (length: string) => `Duração: ${length}`,
  note: 'O arquivo não muda. Na música que está tocando, vale a partir do próximo início.',
};
