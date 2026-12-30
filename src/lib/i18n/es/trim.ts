import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'Recortar',
  start: 'Inicio',
  end: 'Final',
  startEarlier: 'Empezar un poco antes',
  startLater: 'Empezar un poco después',
  endEarlier: 'Terminar un poco antes',
  endLater: 'Terminar un poco después',
  startHere: 'Empezar aquí',
  endHere: 'Terminar aquí',
  play: 'Reproducir',
  stop: 'Parar',
  how: 'Mantén un extremo y muévelo: lo oyes mientras tanto. Toca la canción para oírla desde ahí.',
  findSilence: 'Buscar el silencio',
  noSilence: 'No hay silencio que quitar en ningún extremo.',
  reset: 'Restablecer',
  plays: (length: string) => `Duración: ${length}`,
  note: 'El archivo no cambia. En la canción que suena ahora se aplicará la próxima vez que empiece.',
};
