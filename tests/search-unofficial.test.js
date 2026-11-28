import assert from 'node:assert/strict';
import {eligibleRelease} from '../app/domain/search.js';
for(const name of ['The Legend of Zelda: Ocarina of Time - Gold Quest','The Legend of Zelda: Twilight Princess Randomizer','The Legend of Zelda: Twilight Princess Multiplayer','Unreal Engine The Legend of Zelda: Ocarina of Time','The Legend of Zelda: Ocarina of Time - Expansion Disk','Zelda (Dutch)']) assert.equal(eligibleRelease('',name),false,name);
for(const name of ['The Legend of Zelda: Ocarina of Time','The Legend of Zelda: Ocarina of Time 3D','Unreal Tournament','Tinykin']) assert.equal(eligibleRelease('',name),true,name);
