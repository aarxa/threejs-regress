// usage: node parse-log.mjs e2e.log three.js/examples > results.jsonl
// See lib/parse.mjs for what each result means.

import * as fs from 'fs/promises';
import { exampleNames, parseLog } from './lib/parse.mjs';

const [ logFile, examplesDir ] = process.argv.slice( 2 );

const results = parseLog( await fs.readFile( logFile, 'utf8' ), await exampleNames( examplesDir ) );

for ( const r of results ) console.log( JSON.stringify( r ) );
