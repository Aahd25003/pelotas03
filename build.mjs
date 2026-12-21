import {build} from 'esbuild';
import fs from 'node:fs';
fs.rmSync('dist',{recursive:true,force:true});
fs.cpSync('public','dist',{recursive:true});
await build({entryPoints:['main.jsx'],bundle:true,minify:true,jsx:'automatic',external:['/*.svg','/*.png','/*.jpeg','/*.woff2'],outfile:'dist/portal.js'});
// Never distribute the local drafts with the browser bundle or public repository.
const localFile = 'app/api/minutas.private.json';
const drafts = fs.existsSync(localFile) ? JSON.parse(fs.readFileSync(localFile,'utf8')) : [];
if (!drafts.length) console.warn('Sem minutas privadas. Consulta limitada às normas nacionais e aos documentos adicionais.');
await build({define:{__LOCAL_DRAFTS__:JSON.stringify(drafts)},entryPoints:['worker.js'],bundle:true,minify:true,format:'esm',outfile:'dist/_worker.js'});

import {createHash} from 'node:crypto';
const release=createHash('sha256');
for(const name of fs.readdirSync('dist').sort()) release.update(name).update(fs.readFileSync('dist/'+name));
const version=release.digest('hex').slice(0,16);
const versioned=text=>text.replace(/\/portal\.(js|css)/g,'/portal-'+version+'.$1');
for(const ext of ['js','css'])fs.renameSync('dist/portal.'+ext,'dist/portal-'+version+'.'+ext);
fs.writeFileSync('dist/index.html',versioned(fs.readFileSync('public/index.html','utf8')));
fs.writeFileSync('dist/sw.js',versioned(fs.readFileSync('public/sw.js','utf8')).replace('__RELEASE__',version));
