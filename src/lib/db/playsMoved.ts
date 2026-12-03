/**
 * How many times listens have been moved from one song to another since the
 * app started: a song joined to its copy, a file found under a new name, a
 * history's songs joined to their files as they are fetched. Moving them
 * changes neither how many there are nor the newest, which is all that
 * `playsMark` read, so Stats went on showing a joined song as it was, under
 * the name it had before, until it read the history again five minutes on or
 * at the next start (2 Dec, Kayra). Nothing but a number, so that the
 * identity's plain modules can say so without the database.
 */
let moved = 0;

export function playsMoved(): void {
  moved += 1;
}

export function movesSoFar(): number {
  return moved;
}
