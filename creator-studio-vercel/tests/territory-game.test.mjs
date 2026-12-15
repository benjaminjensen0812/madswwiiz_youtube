import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clubs, edges, initialOwnership, validOwnership, conquer, canConquer, neighbours, landShare} from '../client/territory-game.js';
import {mapData} from '../client/territory-data.js';

const id = name => clubs.findIndex(club => club.id===name);

test('each club begins with one real land region and the full graph connects across both straits',()=>{
  const owners=initialOwnership();
  assert.equal(clubs.length,12);
  assert.equal(new Set(clubs.map(club=>club.id)).size,12);
  assert.ok(validOwnership(owners));
  assert.ok(clubs.every(club=>club.path.startsWith('M')&&club.area>0));
  assert.deepEqual(mapData.links.map(link=>link.name),['Lillebælt','Storebælt']);
  assert.ok(canConquer(owners,id('ach'),id('ob')));
  assert.ok(canConquer(owners,id('ob'),id('bif')));
  const reached=new Set([0]);
  for(let pass=0;pass<clubs.length;pass++)for(const [a,b] of edges){
    if(reached.has(a))reached.add(b);
    if(reached.has(b))reached.add(a);
  }
  assert.equal(reached.size,clubs.length);
});

test('distant regions and eliminated clubs cannot attack; conquer is immutable',()=>{
  const original=initialOwnership();
  assert.equal(canConquer(original,id('fcm'),id('fck')),false);
  assert.throws(()=>conquer(original,id('fcm'),id('fck')));
  assert.throws(()=>conquer(original,0,0));
  const result=conquer(original,id('vff'),id('rfc'));
  assert.notDeepEqual(original,result);
  assert.deepEqual(original,initialOwnership());
  assert.equal(canConquer(result,id('rfc'),id('agf')),false);
  assert.equal(neighbours(result,id('vff')).includes(id('agf')),true);
});

test('the winner takes every territory of an already expanded loser and inherits its neighbors',()=>{
  let owners=conquer(initialOwnership(),id('vff'),id('rfc'));
  owners=conquer(owners,id('fcm'),id('vff'));
  for(const club of ['fcm','vff','rfc'])assert.equal(owners[id(club)],id('fcm'));
  assert.equal(canConquer(owners,id('fcm'),id('agf')),true);
  assert.ok(validOwnership(owners));
  assert.ok(landShare(owners,id('fcm'))>landShare(initialOwnership(),id('fcm')));
});

test('each club can complete a game using only connected captures and survive saving/reloading',()=>{
  for(let winner=0;winner<clubs.length;winner++){
    let owners=initialOwnership();
    for(let turn=0;turn<clubs.length-1;turn++){
      const targets=neighbours(owners,winner);
      assert.ok(targets.length);
      owners=JSON.parse(JSON.stringify(conquer(owners,winner,targets[0])));
      assert.ok(validOwnership(owners));
    }
    assert.ok(owners.every(owner=>owner===winner));
    assert.equal(landShare(owners,winner),100);
    assert.deepEqual(neighbours(owners,winner),[]);
  }
});

test('stored games reject broken, cyclic, out-of-range and disconnected ownership',()=>{
  assert.equal(validOwnership(null),false);
  assert.equal(validOwnership([0]),false);
  const cycle=initialOwnership();cycle[0]=1;cycle[1]=0;
  assert.equal(validOwnership(cycle),false);
  const invalid=initialOwnership();invalid[0]=999;
  assert.equal(validOwnership(invalid),false);
  const disconnected=initialOwnership();disconnected[id('fck')]=id('fcm');
  assert.equal(validOwnership(disconnected),false);
  assert.ok(validOwnership(initialOwnership()));
});
