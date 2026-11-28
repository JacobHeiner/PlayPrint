import assert from 'node:assert/strict';
import { relevance, rankGames, searchQueries } from '../app/domain/search.js';
const games=[{id:'1',name:'The Legend of Zelda: The Wind Waker'},{id:'2',name:'The Legend of Zelda: The Wind Waker HD'},{id:'3',name:'The Legend of Zelda: Breath of the Wild'},{id:'4',name:'Red Dead Redemption 2'},{id:'5',name:"No Man's Sky"}];
for(const [q,id] of [['Wimd Waker','1'],['Windwaker','1'],['BOTW','3'],['Red Ded 2','4'],['NMS','5']]) assert.equal(rankGames(games,q)[0]?.id,id,q);
assert.equal(rankGames([...games,games[0]],'wind waker').length,2);
assert.equal(relevance('Halo 3','wind waker'),0);
assert.ok(searchQueries('Wimd Waker').includes('wind waker'));
