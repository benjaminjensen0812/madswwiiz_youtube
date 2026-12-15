import {mapData} from './territory-data.js';

export const {clubs, borders, links} = mapData;
export const edges = [...borders, ...links].map(({a,b}) => [a,b]);
export const initialOwnership = () => clubs.map((_,index) => index);

export function validOwnership(owners) {
  if (!Array.isArray(owners) || owners.length !== clubs.length ||
      !owners.every(owner => Number.isInteger(owner) && owner >= 0 && owner < clubs.length && owners[owner] === owner)) return false;
  // Every surviving club must own a connected set of game regions.
  for (const owner of new Set(owners)) {
    const reached = new Set([owner]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const [a,b] of edges) {
        if (owners[a] !== owner || owners[b] !== owner) continue;
        if (reached.has(a) && !reached.has(b)) { reached.add(b); changed = true; }
        if (reached.has(b) && !reached.has(a)) { reached.add(a); changed = true; }
      }
    }
    if (owners.some((value,index) => value === owner && !reached.has(index))) return false;
  }
  return true;
}

export function canConquer(owners, winner, loser) {
  return winner !== loser && owners[winner] === winner && owners[loser] === loser &&
    edges.some(([a,b]) => owners[a] === winner && owners[b] === loser || owners[b] === winner && owners[a] === loser);
}

export function neighbours(owners, winner) {
  return [...new Set(owners)].filter(loser => canConquer(owners,winner,loser));
}

export function conquer(owners, winner, loser) {
  if (!canConquer(owners,winner,loser)) throw new Error('De to territorier har ingen fælles grænse eller forbindelse.');
  return owners.map(owner => owner === loser ? winner : owner);
}

export function landShare(owners, owner) {
  const total = clubs.reduce((sum,club) => sum + club.area,0);
  const owned = clubs.reduce((sum,club,index) => sum + (owners[index] === owner ? club.area : 0),0);
  return Math.round(owned / total * 100);
}
