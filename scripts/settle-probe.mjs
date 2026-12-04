// Probe: load a three.js example with three.js's own deterministic injection,
// then step N frames (clock still frozen at 0) and screenshot at checkpoints
// 1, 2, 4, 8, ... Prints, per checkpoint, the share of pixels three.js's rule
// calls different from the previous checkpoint, the mean and max absolute
// difference (0-255), and the share different from the stored screenshot.
//
// Launches Chrome with the flags and Vulkan driver path from three.js's
// puppeteer.js; set PROBE_LOCAL=1 to use plain headless Chrome instead.
//
// usage (from a three.js checkout): node settle-probe.mjs <example> [maxFrames] [outDir]

import * as fs from 'fs/promises';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';

const three = process.cwd();
const require = createRequire( three + '/' );
const puppeteer = ( await import( pathToFileURL( require.resolve( 'puppeteer' ) ) ) ).default;
const { Image } = await import( pathToFileURL( three + '/test/e2e/image.js' ) );
const { createServer } = await import( pathToFileURL( three + '/utils/server.js' ) );

const example = process.argv[ 2 ];
const maxFrames = Number( process.argv[ 3 ] || 256 );
const port = 1236;

const server = createServer();
await new Promise( r => server.listen( port, r ) );

const injection = await fs.readFile( 'test/e2e/deterministic-injection.js', 'utf8' );
const cleanPage = await fs.readFile( 'test/e2e/clean-page.js', 'utf8' );
const build = ( code ) => injection + '\n' + code.replace( /Math\.random\(\) \* 0xffffffff/g, 'Math._random() * 0xffffffff' );
const builds = {};
for ( const b of [ 'three.core.js', 'three.module.js', 'three.webgpu.js' ] ) builds[ b ] = build( await fs.readFile( 'build/' + b, 'utf8' ) );

// Runs before three.js's injection: keep the real rAF and watch WebGPU submits.
const before = `
	window.__nativeRAF = window.requestAnimationFrame.bind( window );
	if ( self.GPUQueue ) {
		const submit = GPUQueue.prototype.submit;
		GPUQueue.prototype.submit = function ( ...args ) { self.__queue = this; return submit.apply( this, args ); };
	}
`;

// Runs after three.js's injection: queue rAF callbacks and step them on demand.
const after = `
	window.__pending = [];
	window.__frames = 0;
	window.requestAnimationFrame = function ( cb ) { window.__pending.push( cb ); return window.__pending.length; };
	window.__step = async function ( n ) {
		for ( let i = 0; i < n; i ++ ) {
			const cbs = window.__pending; window.__pending = [];
			for ( const cb of cbs ) cb( 0 );
			window.__frames ++;
			if ( self.__queue ) await self.__queue.onSubmittedWorkDone();
			await new Promise( r => window.__nativeRAF( r ) );
		}
		return window.__pending.length;
	};
`;

const runner = await fs.readFile( 'test/e2e/puppeteer.js', 'utf8' );
const ciFlags = [ ...runner.match( /const flags = \[([\s\S]*?)\];/ )[ 1 ].matchAll( /'([^']+)'/g ) ].map( m => m[ 1 ] );
const icd = runner.match( /VK_DRIVER_FILES: '([^']+)'/ )?.[ 1 ];
const local = process.env.PROBE_LOCAL === '1';

const browser = await puppeteer.launch( {
	headless: local ? 'new' : false,
	env: local ? process.env : { ...process.env, VK_DRIVER_FILES: icd },
	args: local ? [ '--hide-scrollbars', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist' ] : ciFlags,
	defaultViewport: { width: 800, height: 500 }
} );

const page = await browser.newPage();
await page.evaluateOnNewDocument( before );
await page.evaluateOnNewDocument( injection );
await page.evaluateOnNewDocument( after );
await page.setRequestInterception( true );
page.on( 'request', req => {

	const name = req.url().split( '/build/' )[ 1 ];
	if ( builds[ name ] ) return req.respond( { status: 200, contentType: 'application/javascript', body: builds[ name ] } );
	req.continue();

} );
page.on( 'pageerror', e => console.log( 'pageerror:', e.message ) );

await page.goto( `http://localhost:${ port }/examples/${ example }.html`, { waitUntil: 'networkidle0', timeout: 300000 } );
await page.evaluate( cleanPage );
await page.waitForNetworkIdle( { idleTime: 2000, timeout: 300000 } );

const expected = await Image.read( `examples/screenshots/${ example }.jpg` );
const shot = async () => ( await Image.read( await page.screenshot() ) ).scale( 0.5 );
const mad = ( a, b ) => {

	let sum = 0, max = 0;
	for ( let i = 0; i < a.data.length; i += 4 ) {

		const d = ( Math.abs( a.data[ i ] - b.data[ i ] ) + Math.abs( a.data[ i + 1 ] - b.data[ i + 1 ] ) + Math.abs( a.data[ i + 2 ] - b.data[ i + 2 ] ) ) / 3;
		sum += d; if ( d > max ) max = d;

	}

	return { mean: sum / ( a.data.length / 4 ), max };

};
const pct = ( a, b ) => {

	const diff = a.clone();
	return a.compare( b, diff, 0.1 ) / ( a.width * a.height ) * 100;

};

let previous = null;
let frames = 0;
const outDir = process.argv[ 4 ] || `/tmp/settle-${ example }`;
await fs.mkdir( outDir, { recursive: true } );

for ( let checkpoint = 1; checkpoint <= maxFrames; checkpoint *= 2 ) {

	const t0 = performance.now();
	const pending = await page.evaluate( n => window.__step( n ), checkpoint - frames );
	frames = checkpoint;
	const img = await shot();
	await img.write( `${ outDir }/frame-${ String( frames ).padStart( 4, '0' ) }.jpg`, 95 );
	const vsPrev = previous ? pct( previous, img ) : NaN;
	const vsExpected = pct( expected, img );
	const m = previous ? mad( previous, img ) : { mean: NaN, max: NaN };
	console.log( `frame ${ String( frames ).padStart( 4 ) }  vs previous ${ vsPrev.toFixed( 2 ).padStart( 6 ) }%  mean|d| ${ m.mean.toFixed( 3 ).padStart( 7 ) } max ${ String( Math.round( m.max ) ).padStart( 3 ) }  vs stored ${ vsExpected.toFixed( 2 ).padStart( 6 ) }%  pending rAF ${ pending }  (${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) }s)` );
	previous = img;

}

await browser.close();
server.close();
