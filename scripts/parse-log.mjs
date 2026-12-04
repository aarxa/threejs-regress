// Turns a three.js puppeteer.js log into one JSON line per example.
//
// usage: node parse-log.mjs e2e.log three.js/examples > results.jsonl
//
// result is one of:
//   pass         diff under three.js's limit
//   diff         screenshot differs too much
//   error        page error, load/render failure or missing screenshot
//   device_lost  WebGPU device lost and no result after it (three.js counts this as a pass)
//   no_result    the example never reported anything

import * as fs from 'fs/promises';

const [ logFile, examplesDir ] = process.argv.slice( 2 );

const names = ( await fs.readdir( examplesDir ) )
	.filter( f => f.endsWith( '.html' ) && f !== 'index.html' )
	.map( f => f.slice( 0, - 5 ) )
	.sort( ( a, b ) => b.length - a.length ); // longest first, so ssr_mirror wins over ssr

const log = ( await fs.readFile( logFile, 'utf8' ) ).replace( /\x1b\[[0-9;]*m/g, '' );

const results = new Map();

function get( name ) {

	if ( ! results.has( name ) ) results.set( name, { example: name, result: 'no_result', diff: null, seconds: null, retries: { timeout: 0, black: 0, device_lost: 0 }, errors: [], warnings: 0 } );
	return results.get( name );

}

function find( line ) {

	for ( const name of names ) {

		if ( new RegExp( `(^|[^a-z0-9_-])${ name }($|[^a-z0-9_-])` ).test( line ) ) return name;

	}

	return null;

}

for ( const raw of log.split( '\n' ) ) {

	const line = raw.trim();
	if ( line === '' || line.startsWith( 'at ' ) ) continue;

	let m;

	if ( line.startsWith( 'examples: ' ) ) {

		for ( const name of line.slice( 10 ).split( ' ' ).filter( Boolean ) ) get( name );
		continue;

	}

	if ( ( m = line.match( /^\[measure\](\S+) diff=([\d.]+) t=([\d.]+)/ ) ) ) {

		const r = get( m[ 1 ] );
		r.diff = Number( m[ 2 ] );
		r.seconds = Number( m[ 3 ] );
		continue;

	}

	const name = find( line );
	if ( name === null ) continue;
	const r = get( name );

	if ( line.startsWith( '[Browser]' ) ) continue;

	if ( ( m = line.match( /^Diff ([\d.]+)% in file:/ ) ) ) {

		r.result = 'pass';
		r.diff ??= Number( m[ 1 ] );

	} else if ( ( m = line.match( /Diff wrong in ([\d.]+)% of pixels/ ) ) ) {

		r.result = 'diff';
		r.diff ??= Number( m[ 1 ] );

	} else if ( /^Retrying .* after timeout/.test( line ) ) {

		r.retries.timeout ++;

	} else if ( /^Retrying .* after black screenshot/.test( line ) ) {

		r.retries.black ++;

	} else if ( /WebGPU Device Lost/.test( line ) ) {

		r.retries.device_lost ++;
		if ( r.result === 'no_result' ) r.result = 'device_lost';
		r.errors.push( line.slice( 0, 300 ) );

	} else if ( line.startsWith( 'Error:' ) ) {

		r.result = 'error';
		r.errors.push( line.slice( 0, 300 ) );

	} else if ( /^Warning!/.test( line ) ) {

		r.errors.push( line.slice( 0, 300 ) );

	} else if ( line.startsWith( name + ':' ) ) {

		r.warnings ++; // console warning printed by the page

	}

}

for ( const r of results.values() ) console.log( JSON.stringify( r ) );
