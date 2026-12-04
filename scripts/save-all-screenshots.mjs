// Patches three.js's test/e2e/puppeteer.js in a CI checkout so that it
// (1) writes the actual screenshot of every example, not only failures, and
// (2) logs the exact share of differing pixels and the time taken: t= is
// puppeteer.js's own load-and-render time, total= adds the screenshot and compare.
// Nothing about how pages are loaded, rendered or compared changes.
//
// usage: node save-all-screenshots.mjs test/e2e/puppeteer.js

import * as fs from 'fs/promises';

const file = process.argv[ 2 ];
let source = await fs.readFile( file, 'utf8' );

const patches = [
	{
		anchor: 'const differentPixels = numDifferentPixels / ( actual.width * actual.height ) * 100;',
		add: '\n\t\t\t\tconsole.log( `[measure] ${ file } diff=${ differentPixels.toFixed( 4 ) } t=${ pageElapsed.toFixed( 1 ) } total=${ ( ( performance.now() - pageStart ) / 1000 ).toFixed( 1 ) }` );'
	},
	{
		anchor: 'if ( differentPixels < maxDifferentPixels ) {',
		add: '\n\n\t\t\t\t\tawait screenshot.write( `test/e2e/output-screenshots/${ file }-actual.jpg`, jpgQuality );'
	}
];

for ( const { anchor, add } of patches ) {

	const count = source.split( anchor ).length - 1;
	if ( count !== 1 ) throw new Error( `Expected one match for "${ anchor }", found ${ count }. puppeteer.js changed; update this script.` );
	source = source.replace( anchor, anchor + add );

}

await fs.writeFile( file, source );
console.log( `Patched ${ file }` );
