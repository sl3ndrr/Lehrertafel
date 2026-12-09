
export interface Person {
  readonly id: number;
  name: string;
  present: boolean;
}

export function parseNames(text: string): string[] {
  return text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
}

export function shuffle<T>(values: readonly T[], random = Math.random): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export function suggestSizes(count: number, size: number): number[] {
  const sizes = Array<number>(Math.floor(count / size)).fill(size);
  const rest = count % size;
  if (rest > 0) sizes.push(rest);
  return sizes;
}

export function validSizes(sizes: readonly number[], count: number): boolean {
  return count > 0 && sizes.every((size) => Number.isInteger(size) && size > 0) &&
    sizes.reduce((sum, size) => sum + size, 0) === count;
}

export function allocateGroups(people: readonly Person[], sizes: readonly number[], random = Math.random): Person[][] {
  const available = people.filter((person) => person.present);
  if (!validSizes(sizes, available.length)) throw new Error('Die Gruppengrößen müssen genau zu den Anwesenden passen.');
  const shuffled = shuffle(available, random);
  let from = 0;
  return sizes.map((size) => {
    const group = shuffled.slice(from, from + size).map((person) => ({ ...person }));
    from += size;
    return group;
  });
}

export class NameBag {
  private readonly used = new Set<number>();

  available(people: readonly Person[], uniqueRound: boolean): Person[] {
    return people.filter((person) => person.present && (!uniqueRound || !this.used.has(person.id)));
  }

  draw(people: readonly Person[], count: number, uniqueRound: boolean, random = Math.random): Person[] {
    const candidates = this.available(people, uniqueRound);
    if (!Number.isInteger(count) || count < 1 || count > candidates.length) return [];
    const result = shuffle(candidates, random).slice(0, count).map((person) => ({ ...person }));
    if (uniqueRound) for (const person of result) this.used.add(person.id);
    return result;
  }

  reset(): void {
    this.used.clear();
  }
}
