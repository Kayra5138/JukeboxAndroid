import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  A period is said two ways inside the recap's sentences: as a time on its own
  ("esta semana", "en los últimos 7 días", "hasta ahora") and after "de" as a
  possession ("de esta semana", "de los últimos 7 días", "de siempre"). Each is
  written out in full, because the article and the "de" fuse ("del mes
  pasado") and all time is a different phrase in each.

  The recap's leads are written without a verb in the past ("Lo más escuchado
  esta semana", "Tu compañía de ayer"), which avoids choosing between "has
  escuchado" (Spain) and "escuchaste" (Latin America).
*/
type Said = Record<Exclude<PeriodId, 'all'>, string>;

const by = (period: PeriodId, which: Which, said: Record<Which, Said> & { all: string }) =>
  period === 'all' ? said.all : said[which][period];

/** The period as a time of its own: `esta semana`. */
const when = (period: PeriodId, which: Which) =>
  by(period, which, {
    this: { day: 'hoy', week: 'esta semana', month: 'este mes', year: 'este año' },
    last: { day: 'ayer', week: 'la semana pasada', month: 'el mes pasado', year: 'el año pasado' },
    rolling: {
      day: 'en las últimas 24 horas',
      week: 'en los últimos 7 días',
      month: 'en los últimos 30 días',
      year: 'en los últimos 12 meses',
    },
    all: 'hasta ahora',
  });

/** The period after "de": `de esta semana`. */
const of = (period: PeriodId, which: Which) =>
  by(period, which, {
    this: { day: 'de hoy', week: 'de esta semana', month: 'de este mes', year: 'de este año' },
    last: { day: 'de ayer', week: 'de la semana pasada', month: 'del mes pasado', year: 'del año pasado' },
    rolling: {
      day: 'de las últimas 24 horas',
      week: 'de los últimos 7 días',
      month: 'de los últimos 30 días',
      year: 'de los últimos 12 meses',
    },
    all: 'de siempre',
  });

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/* Spanish writes the names of days and months in small letters. */
const weekdays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const months = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/* The per cent sign is written after a non-breaking space in Spanish: `12 %`. */
const percent = (value: number) => `${value} %`;

export const stats: Strings['stats'] = {

  period: {
    labels: { day: 'Día', week: 'Semana', month: 'Mes', year: 'Año', all: 'Todo' },
    which: {
      day: { last: 'Ayer', this: 'Hoy', rolling: 'Últimas 24 horas' },
      week: { last: 'Semana pasada', this: 'Esta semana', rolling: 'Últimos 7 días' },
      month: { last: 'Mes pasado', this: 'Este mes', rolling: 'Últimos 30 días' },
      year: { last: 'Año pasado', this: 'Este año', rolling: 'Últimos 12 meses' },
    },
    allTime: 'Desde siempre',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    versus: (period, which) =>
      by(period, which, {
        this: {
          day: 'frente a ayer',
          week: 'frente a la semana pasada',
          month: 'frente al mes pasado',
          year: 'frente al año pasado',
        },
        last: {
          day: 'frente al día anterior',
          week: 'frente a la semana anterior',
          month: 'frente al mes anterior',
          year: 'frente al año anterior',
        },
        rolling: {
          day: 'frente a las 24 horas anteriores',
          week: 'frente a los 7 días anteriores',
          month: 'frente a los 30 días anteriores',
          year: 'frente a los 12 meses anteriores',
        },
        all: '',
      }),
  },

  /* Tight, as the English is: these sit in cards a few characters wide. */
  duration: {
    seconds: (seconds) => `${seconds}s`,
    minutes: (minutes) => `${minutes}min`,
    hours: (hours) => `${hours}h`,
    hoursMinutes: (hours, minutes) => `${hours}h ${minutes}min`,
  },

  figures: {
    plays: 'Escuchas',
    minutes: 'Minutos',
    listened: 'Escuchado',
    tracks: 'Pistas',
    artists: 'Artistas',
    finished: 'Completas',
    aDay: 'Al día',
    peakHour: 'Hora favorita',
    streak: 'Racha',
    days: (count) => `${count} ${oneOrMany(count, 'día', 'días')}`,
  },

  chart: {
    /* `Jueves, 24 de septiembre`. */
    day: (date) =>
      `${capitalised(weekdays[(date.getDay() + 6) % 7]!)}, ${date.getDate()} de ${months[date.getMonth()]}`,
    /* `Septiembre de 2026`. */
    month: (date) => `${capitalised(months[date.getMonth()]!)} de ${date.getFullYear()}`,
    /* `14 de marzo`. */
    date: (date) => `${date.getDate()} de ${months[date.getMonth()]}`,
    monthName: (date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Aún no has escuchado nada.',
    emptyBody:
      'Una pista cuenta cuando has escuchado treinta segundos de ella, o la mitad si dura menos de un minuto.',
    recap: 'Resumen',
    openRecap: 'Abrir tu resumen',
    changeFigure: (change) => `${arrow(change)} ${percent(Math.abs(change))}`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'Aún no hay nada en este periodo',
    time: 'Tiempo',
    plays: 'Escuchas',
    playsCount: (count) => `${count} ${oneOrMany(count, 'escucha', 'escuchas')}`,
    was: (before) => `antes: ${before}`,
    lists: { tracks: 'Pistas', artists: 'Artistas', genres: 'Géneros' },
    lookUpForGenres: 'Busca los datos de las pistas para reunir géneros.',
    nothingInPeriod: 'Nada en este periodo.',
  },

  report: {
    tracksHeading: 'Tus canciones favoritas',
    tracksLead: (period, which) => `Lo más escuchado ${when(period, which)}`,
    artistsHeading: 'Tus artistas favoritos',
    artistsLead: (period, which) => `Tu compañía ${of(period, which)}`,
    genresHeading: 'Tu sonido',
    genresLead: (period, which) => `Los colores ${of(period, which)}`,
    clockHeading: 'Tus horas',
    /* [hour] is `14:00`; one o'clock takes the singular article, `la 01:00`. */
    clockLead: (hour) => `Escuchas sobre todo hacia ${hour.startsWith('01:') ? 'la' : 'las'} ${hour}`,
    numbersHeading: 'En cifras',
    tapesHeading: 'Tus cintas',
    tapesLead: 'Lo que escuchaste además de música',
    tapeLead: 'Lo más escuchado además de música',
    streakDays: (count) => oneOrMany(count, '1 día', `${count} días`),
    firstHeading: {
      day: 'Tu día empezó con',
      week: 'Tu semana empezó con',
      month: 'Tu mes empezó con',
      year: 'Tu año empezó con',
      all: 'Todo empezó con',
    },
    obsessionHeading: 'Tu obsesión',
    newFacesHeading: 'Caras nuevas',
    albumHeading: {
      day: 'Tu álbum del día',
      week: 'Tu álbum de la semana',
      month: 'Tu álbum del mes',
      year: 'Tu álbum del año',
      all: 'Tu álbum de siempre',
    },
    monthsHeading: 'Mes a mes',
    listenerHeading: 'Tu tipo de oyente',
  },

  cards: {
    listenedFor: 'Tiempo de escucha',
    change: (change, comparison) => `${arrow(change)} ${percent(Math.abs(change))} ${comparison}`,
    numberOne: 'NÚMERO UNO',
    plays: (count) => oneOrMany(count, '1 escucha', `${count} escuchas`),
    minutesWord: (count) => oneOrMany(count, 'minuto', 'minutos'),
    minutesShort: (count) => `${count} min`,
    minutes: (count) => oneOrMany(count, '1 minuto', `${count} minutos`),
    perDay: (amount) => `De media, ${amount} al día`,
    total: (amount) => `${amount} en total`,
    mostPlayed: 'Lo más escuchado',
    mostPlayedArtist: 'Artista más escuchado',
    tapesCount: (heard, finished) => `${oneOrMany(heard, '1 cinta', `${heard} cintas`)}${finished > 0 ? ` · ${finished} terminadas` : ''}`,
    tapeFinished: 'terminada',
    episodes: (count) => oneOrMany(count, '1 episodio', `${count} episodios`),
    progressIn: (share) => `${share} escuchado`,
    andMore: (names) => `y ${names}`,
    photos: (count, names, licences) => `${count === 1 ? 'Foto' : 'Fotos'}: ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…y terminó con ${title}, el ${date}`,
    obsessionLine: (date, count) => `El ${date} la escuchaste ${count} veces.`,
    obsessionOneDay: 'En un solo día.',
    newFacesWord: (count) => oneOrMany(count, 'artista que escuchaste por primera vez', 'artistas que escuchaste por primera vez'),
    stuck: 'Tu gran descubrimiento',
    biggestMonth: (month, amount) => `Tu mes más intenso: ${month}, ${amount}`,
    mostIn: (month) => `Lo más escuchado en ${month}`,
    listeners: {
      night: { name: 'Ave nocturna', line: 'Tu música sale cuando oscurece.' },
      early: { name: 'Madrugador', line: 'Tu día empieza con una canción.' },
      devoted: { name: 'Fan fiel', line: 'Un artista tiene tu corazón.' },
      repeat: { name: 'En bucle', line: 'Cuando una canción te atrapa, la vuelves a poner.' },
      explorer: { name: 'Explorador', line: 'Siempre buscando a alguien nuevo.' },
      restless: { name: 'Inquieto', line: 'Siguiente, siguiente, siguiente: sabes lo que quieres.' },
      whole: { name: 'Hasta el final', line: 'Dejas que cada canción suene hasta el final.' },
      allRounder: { name: 'La mixtape', line: 'Ningún hábito fijo: un poco de todo.' },
    },
    listenerChips: {
      night: (share) => `${share} de noche`,
      morning: (share) => `${share} por la mañana`,
      top: (share) => `${share} un solo artista`,
      replay: (share) => `${share} repeticiones`,
      fresh: (share) => `${share} artistas nuevos`,
      finished: (share) => `${share} terminadas`,
    },
  },

  customize: {
    title: 'Editar resumen',
    content: 'Contenido',
    rank: 'Ordenado por',
    rankTime: 'Tiempo',
    rankPlays: 'Escuchas',
    rows: 'Las listas muestran',
    five: 'Top 5',
    ten: 'Top 10',
    time: 'Tiempo en',
    minutes: 'Minutos',
    hours: 'Horas',
    plays: 'Escuchas en las filas',
    playsNote: 'Cuántas veces, bajo el tiempo.',
    totals: 'Total bajo las listas',
    totalsNote: 'El tiempo total escuchado, bajo las listas y las horas.',
    compare: 'Comparar con antes',
    compareNote: 'La primera tarjeta dice cómo cambió el tiempo escuchado respecto al periodo anterior.',
    daily: 'Media diaria',
    dailyNote: 'Bajo las horas: cuánto dio un día de media.',
    minutesOnRows: 'Tiempo en las filas',
    minutesNote: 'Cuánto se escuchó cada uno.',
    look: 'Apariencia',
    wall: 'Muro de portadas',
    wallOff: 'No',
    wallFaint: 'Suave',
    wallNormal: 'Medio',
    wallStrong: 'Marcado',
    colours: 'Colores',
    coloursCover: 'Portadas',
    coloursPalette: 'Paleta',
    coloursTheme: 'Tema',
    backdrop: 'Fondo',
    backdropGradient: 'Degradado',
    backdropBlurred: 'Portada difuminada',
    backdropStripes: 'Franjas',
    backdropGrooves: 'Surcos',
    backdropWave: 'Onda sonora',
    backdropShapes: 'Formas',
    backdropDots: 'Trama',
    backdropNote: 'La primera tarjeta, las canciones, las cifras y la última tarjeta mantienen el suyo.',
    size: 'Tamaño',
    sizeStory: 'Historia 9:16',
    sizePost: 'Publicación 4:5',
    sizeSquare: 'Cuadrado',
    tapes: 'Cintas y pódcasts',
    tapesCards: 'Sus propias tarjetas al final',
    tapesNote: 'Nunca se cuentan con la música, sea cual sea este ajuste: un libro largo quedaría por encima de las canciones.',
    reset: 'Restablecer valores predeterminados',
    resetAsk: '¿Volver el resumen a como viene?',
    resetNote: 'Cada opción vuelve a como viene y cada título al suyo. Lo oculto sigue oculto.',
    resetYes: 'Restablecer',
    photos: 'Fotos de artistas',
    photosNote: 'Las fotos llevan su crédito al pie de la tarjeta, como piden sus licencias. Desactivado, un artista aparece con la portada de su canción más escuchada.',
    words: 'Textos',
    headings: 'Títulos',
    headingHint: 'Si se deja vacío, la tarjeta usa el suyo.',
    name: 'JUKEBOX y su logo',
    date: 'Periodo',
    home: 'Dirección web',
    hidden: 'Ocultos',
    hiddenNote: 'No aparecen en las listas ni en la última tarjeta. Los totales los siguen contando: se escucharon.',
    findToHide: 'Busca una canción o un artista para ocultar',
    anArtist: 'Artista',
    hide: 'Ocultar',
    show: 'Mostrar',
    nothingHidden: 'No hay nada oculto.',
    cards: 'Tarjetas',
    cardsNote: 'Cada una aparece solo si hay suficiente que contar: mes a mes para un año o todo, caras nuevas si hay escuchas de antes.',
    cardFirst: 'La primera canción',
    cardObsession: 'Tu obsesión',
    cardNewFaces: 'Caras nuevas',
    cardAlbum: 'El álbum del periodo',
    cardMonths: 'Mes a mes',
    cardListener: 'Tipo de oyente',
  },

  yearRecap: {
    ready: (year) => `Tu resumen de ${year} está listo`,
    see: 'Ver',
  },
  viewer: {
    share: 'Compartir',
    saved: 'Guardado en tu galería.',
    cannotSave: 'Instala la versión actualizada de la app para guardar imágenes.',
    cannotShare: 'Instala la versión actualizada de la app para compartir imágenes.',
    whole: 'Ver en pantalla completa',
    customize: 'Personalizar',
    which: (at, of) => `Tarjeta ${at} de ${of}`,
    failed: 'No ha funcionado. Inténtalo de nuevo.',
  },
};
