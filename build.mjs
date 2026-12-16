import {build} from 'esbuild';
import fs from 'node:fs';
fs.rmSync('dist',{recursive:true,force:true});
fs.cpSync('public','dist',{recursive:true});
await build({entryPoints:['main.jsx'],bundle:true,minify:true,jsx:'automatic',external:['/*.svg','/*.png','/*.jpeg','/*.woff2'],outfile:'dist/portal.js'});
await build({entryPoints:['worker.js'],bundle:true,minify:true,format:'esm',outfile:'dist/_worker.js'});
