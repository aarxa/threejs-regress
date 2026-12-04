// Prints the examples one CI job should run.
// Run from a three.js checkout.
//
// usage: node list-examples.mjs skipped <shard> <shards>
//        node list-examples.mjs list <shard> <shards> name1 name2 ...

import * as fs from 'fs/promises';

const [ suite, shard, shards, ...given ] = process.argv.slice( 2 );

let names;

if ( suite === 'skipped' ) {

	const runner = await fs.readFile( 'test/e2e/puppeteer.js', 'utf8' );
	const block = runner.match( /const exceptionList = \[([\s\S]*?)\];/ )[ 1 ];
	names = [ ...block.matchAll( /^\s*'([a-z0-9_-]+)'/gm ) ].map( m => m[ 1 ] );

} else if ( suite === 'list' ) {

	names = given;

} else {

	throw new Error( `Unknown suite: ${ suite }` );

}

// Round-robin, so the slow examples (listed together in three.js) spread over shards.
console.log( names.filter( ( name, i ) => i % Number( shards ) === Number( shard ) ).join( ' ' ) );
