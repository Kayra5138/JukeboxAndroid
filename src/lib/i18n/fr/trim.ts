import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'Rogner',
  start: 'Début',
  end: 'Fin',
  startEarlier: 'Commencer un peu plus tôt',
  startLater: 'Commencer un peu plus tard',
  endEarlier: 'Finir un peu plus tôt',
  endLater: 'Finir un peu plus tard',
  startHere: 'Commencer ici',
  endHere: 'Finir ici',
  play: 'Lire',
  stop: 'Arrêter',
  how: 'Maintenez une extrémité et déplacez-la : vous l’entendez en même temps. Touchez le titre pour écouter à partir de là.',
  findSilence: 'Trouver le silence',
  noSilence: 'Aucun silence à retirer au début ni à la fin.',
  reset: 'Réinitialiser',
  plays: (length: string) => `Durée de lecture : ${length}`,
  note: 'Le fichier n’est pas modifié. Pour le titre en cours, cela vaudra à sa prochaine lecture.',
};
