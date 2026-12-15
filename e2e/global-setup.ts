import {mkdir} from 'node:fs/promises';import path from 'node:path';
export default async function setup(){const dir=path.resolve('e2e/.data');await mkdir(dir,{recursive:true});await mkdir(path.resolve('test-results'),{recursive:true});}
