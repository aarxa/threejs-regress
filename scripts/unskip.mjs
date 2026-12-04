// Removes examples from the exception list in three.js's test/e2e/puppeteer.js,
// so the regular suite runs them like any other example.
//
//   node unskip.mjs <path to puppeteer.js> <example> [example ...]
//
// Fails if a name isn't on the list exactly once. Empty group headings and
// trailing commas are left alone: this is for testing, not the upstream diff.

import fs from 'node:fs';

const [ file, ...names ] = process.argv.slice( 2 );
if ( ! file || names.length === 0 ) throw new Error( 'usage: node unskip.mjs <puppeteer.js> <example> [example ...]' );

const source = fs.readFileSync( file, 'utf8' );
const start = source.indexOf( 'const exceptionList = [' );
const end = source.indexOf( '];', start );
if ( start < 0 || end < 0 ) throw new Error( 'exceptionList not found in ' + file );

let list = source.slice( start, end );
for ( const name of names ) {

	const line = new RegExp( `^[ \\t]*'${ name.replace( /[-]/g, '\\-' ) }',?[^\\n]*\\n`, 'gm' );
	const count = ( list.match( line ) || [] ).length;
	if ( count !== 1 ) throw new Error( `${ name }: found ${ count } times on the exception list, expected 1` );
	list = list.replace( line, '' );

}

fs.writeFileSync( file, source.slice( 0, start ) + list + source.slice( end ) );
console.log( `removed ${ names.length } from the exception list: ${ names.join( ' ' ) }` );
