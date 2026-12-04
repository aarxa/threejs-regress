// Prints which WebGPU adapter and WebGL renderer Chrome gets when it is
// launched with the same flags and environment as three.js's puppeteer.js.
// Run from a three.js checkout (it reads test/e2e/puppeteer.js and uses
// three.js's own puppeteer install).
//
// usage: node path/to/gpu-info.mjs

import * as fs from 'fs/promises';
import { createServer } from 'http';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';

const require = createRequire( process.cwd() + '/' );
const puppeteer = ( await import( pathToFileURL( require.resolve( 'puppeteer' ) ) ) ).default;

const runner = await fs.readFile( 'test/e2e/puppeteer.js', 'utf8' );
const flags = [ ...runner.match( /const flags = \[([\s\S]*?)\];/ )[ 1 ].matchAll( /'([^']+)'/g ) ].map( m => m[ 1 ] );
const icd = runner.match( /VK_DRIVER_FILES: '([^']+)'/ )?.[ 1 ];

console.log( 'flags:', flags.join( ' ' ) );
console.log( 'VK_DRIVER_FILES in puppeteer.js:', icd );

try {

	console.log( 'files in /usr/share/vulkan/icd.d:', ( await fs.readdir( '/usr/share/vulkan/icd.d' ) ).join( ' ' ) );

} catch ( e ) {

	console.log( 'no /usr/share/vulkan/icd.d' );

}

const server = createServer( ( req, res ) => res.end( '<!doctype html><title>gpu</title>' ) ).listen( 1235 );

const browser = await puppeteer.launch( {
	headless: false,
	env: { ...process.env, VK_DRIVER_FILES: icd },
	args: flags
} );

const page = await browser.newPage();
await page.goto( 'http://localhost:1235/' );

const info = await page.evaluate( async () => {

	const out = {};

	try {

		const adapter = await navigator.gpu?.requestAdapter();
		out.webgpu = adapter ? { ...adapter.info, vendor: adapter.info.vendor, architecture: adapter.info.architecture, device: adapter.info.device, description: adapter.info.description } : null;

	} catch ( e ) {

		out.webgpu = 'error: ' + e.message;

	}

	const gl = document.createElement( 'canvas' ).getContext( 'webgl2' );
	const ext = gl?.getExtension( 'WEBGL_debug_renderer_info' );
	out.webgl = gl ? ( ext ? gl.getParameter( ext.UNMASKED_RENDERER_WEBGL ) : gl.getParameter( gl.RENDERER ) ) : null;

	return out;

} );

console.log( 'webgpu adapter:', JSON.stringify( info.webgpu ) );
console.log( 'webgl renderer:', info.webgl );

await browser.close();
server.close();
