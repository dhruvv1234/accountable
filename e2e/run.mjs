import {spawn,spawnSync} from 'node:child_process';
import {mkdir,readdir,rm} from 'node:fs/promises';
import {once} from 'node:events';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dataDir=path.join(root,'e2e','.data');
await mkdir(dataDir,{recursive:true});
const env={...process.env,ACCOUNTABLE_TEST_DB:path.join(dataDir,`browser-proof-${process.pid}.db`)};
const processes=[];
function start(command,args,name){
 const child=spawn(command,args,{cwd:root,env,stdio:'inherit',windowsHide:true});
 child.name=name;processes.push(child);return child;
}
function stop(child){
 if(!child.pid)return;
 if(child.exitCode===null)child.kill('SIGTERM');
}
async function halt(child){
 if(child.exitCode!==null)return;
 stop(child);
 await Promise.race([once(child,'exit'),new Promise(resolve=>setTimeout(resolve,2500))]);
}
async function removeTemporaryFile(file){
 for(let attempt=0;attempt<10;attempt++){
  try{await rm(file,{force:true});return}catch(error){if(error.code!=='EBUSY'||attempt===9)throw error;await new Promise(resolve=>setTimeout(resolve,250))}
 }
}
async function waitFor(url,child){
 const until=Date.now()+120000;
 while(Date.now()<until){
  if(child.exitCode!==null)throw new Error(`${child.name} exited before becoming ready`);
  try{const response=await fetch(url);if(response.ok)return}catch{}
  await new Promise(resolve=>setTimeout(resolve,350));
 }
 throw new Error(`${child.name} did not become ready at ${url}`);
}
let result=1;
try{
 const sync=spawnSync('uv',['--cache-dir','.uv-cache','sync','--project','backend'],{cwd:root,env,stdio:'inherit',windowsHide:true});
 if(sync.status!==0)throw new Error('Could not prepare the backend environment');
 const python=process.platform==='win32'?path.join(root,'backend','.venv','Scripts','python.exe'):path.join(root,'backend','.venv','bin','python');
 const api=start(python,['-m','uvicorn','backend.app.main:app','--host','127.0.0.1','--port','8000'],'API');
 await waitFor('http://127.0.0.1:8000/api/health',api);
 const web=start(process.execPath,['node_modules/vite/bin/vite.js','frontend','--host','127.0.0.1','--port','5173'],'Frontend');
 await waitFor('http://127.0.0.1:5173/',web);
 const runner=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test'],{cwd:root,env,stdio:'inherit',windowsHide:true});
 result=runner.status??1;
}catch(error){console.error(error);result=1}
finally{
 for(const child of processes.reverse())await halt(child);
 for(const name of await readdir(dataDir))if(/^browser-proof-\d+\.db(?:-(?:journal|wal|shm))?$/.test(name))await removeTemporaryFile(path.join(dataDir,name));
}
process.exitCode=result;
