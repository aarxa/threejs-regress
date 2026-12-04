// Combines the per-job results of one or more workflow runs.
//
//   gh run download <run-id> -D runs/<run-id>
//   node scripts/summarize.mjs runs/<run-id> [more dirs] > summary.md
//
// Re-parses each job's raw e2e.log (so parser fixes apply to old runs) and
// writes a markdown table, one row per example, to stdout, plus summary.json
// next to the first directory. Example names come from sources/three.js/examples.

import * as fs from 'fs/promises';
import * as path from 'path';
import { exampleNames, parseLog } from './lib/parse.mjs';

const dirs = process.argv.slice( 2 );
const names = await exampleNames( new URL( '../sources/three.js/examples', import.meta.url ).pathname );
const rows = new Map();
const gpu = new Set();

for ( const dir of dirs ) {

	for ( const job of await fs.readdir( dir ) ) {

		const jobDir = path.join( dir, job );

		try {

			for ( const line of ( await fs.readFile( path.join( jobDir, 'gpu-info.txt' ), 'utf8' ) ).split( '\n' ) ) {

				if ( /^(webgpu adapter|webgl renderer|files in|VK_DRIVER)/.test( line ) ) gpu.add( line.trim() );

			}

		} catch ( e ) {}

		let text;

		try {

			text = await fs.readFile( path.join( jobDir, 'e2e.log' ), 'utf8' );

		} catch ( e ) {

			continue;

		}

		for ( const r of parseLog( text, names ) ) {

			if ( ! rows.has( r.example ) ) rows.set( r.example, { example: r.example, runs: [] } );
			rows.get( r.example ).runs.push( { job: path.join( path.basename( dir ), job ), ...r } );

		}

	}

}

const median = ( xs ) => {

	const s = xs.filter( x => x !== null ).sort( ( a, b ) => a - b );
	return s.length ? s[ Math.floor( ( s.length - 1 ) / 2 ) ] : null;

};

const summary = [];

for ( const { example, runs } of [ ...rows.values() ].sort( ( a, b ) => a.example.localeCompare( b.example ) ) ) {

	const count = {};
	for ( const r of runs ) count[ r.result ] = ( count[ r.result ] || 0 ) + 1;

	const diffs = runs.map( r => r.diff ).filter( d => d !== null );
	const retries = runs.reduce( ( a, r ) => a + r.retries.timeout + r.retries.black + r.retries.device_lost, 0 );
	const errors = [ ...new Set( runs.flatMap( r => r.errors ).map( e => e.replace( example, '…' ).replace( /\(\d+(\.\d+)?s\)/, '' ).replace( /[\d.]+%/, 'N%' ) ) ) ];

	summary.push( {
		example,
		runs: runs.length,
		count,
		diff_median: median( diffs ),
		diff_min: diffs.length ? Math.min( ...diffs ) : null,
		diff_max: diffs.length ? Math.max( ...diffs ) : null,
		seconds_median: median( runs.map( r => r.seconds ) ),
		retries,
		errors: errors.slice( 0, 3 )
	} );

}

await fs.writeFile( path.join( path.dirname( dirs[ 0 ] ), 'summary.json' ), JSON.stringify( summary, null, '\t' ) );

console.log( [ ...gpu ].map( g => '- ' + g ).join( '\n' ) + '\n' );
console.log( '| example | runs | pass | diff | error | device lost | no result | diff % (median, min–max) | s | retries | first error |' );
console.log( '|---|---|---|---|---|---|---|---|---|---|---|' );

for ( const s of summary ) {

	const c = ( k ) => s.count[ k ] || '';
	const d = s.diff_median === null ? '' : `${ s.diff_median.toFixed( 2 ) } (${ s.diff_min.toFixed( 2 ) }–${ s.diff_max.toFixed( 2 ) })`;
	const e = ( s.errors[ 0 ] || '' ).replace( /\|/g, '\\|' ).slice( 0, 140 );
	console.log( `| ${ s.example } | ${ s.runs } | ${ c( 'pass' ) } | ${ c( 'diff' ) } | ${ c( 'error' ) } | ${ c( 'device_lost' ) } | ${ c( 'no_result' ) } | ${ d } | ${ s.seconds_median ?? '' } | ${ s.retries || '' } | ${ e } |` );

}
