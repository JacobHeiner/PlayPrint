import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const version=readFileSync('src/ui/release-notes.ts','utf8').match(/\[\s*['"](\d+\.\d+(?:\.\d+)?)['"]/)[1];
const walk=p=>readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(p,e.name)):[join(p,e.name)]);
const imports=Object.fromEntries(walk('app').filter(p=>p.endsWith('.js')).sort().map(p=>['./'+p,'./'+p+'?v='+version]));
let html=readFileSync('index.html','utf8');
html=html.replace(/<title>PlayPrint V[^<]+<\/title>/,'<title>PlayPrint V'+version+'</title>').replace(/(href="\.\/styles\/[^"?]+\.css)(?:\?v=[^"]*)?"/g,'$1?v='+version+'"').replace(/(src="\.\/app\/main\.js)(?:\?v=[^"]*)?"/g,'$1?v='+version+'"').replace(/(<script type="importmap" id="release-imports">)[\s\S]*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({imports})+b);
writeFileSync('index.html',html);
