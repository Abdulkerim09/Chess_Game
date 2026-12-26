// Drives the built app over the Chromium debugging port:
//   node desktop/smoke-test.mjs <app> <screenshot.png>
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [app, screenshot] = process.argv.slice(2);
const PORT = 9333;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const child = spawn(app, [], {
    stdio: 'inherit',
    env: {
        ...process.env,
        QTWEBENGINE_REMOTE_DEBUGGING: String(PORT),
        QTWEBENGINE_CHROMIUM_FLAGS: '--disable-gpu --remote-allow-origins=*'
    }
});

async function until(what, check, ms = 30000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        const value = await Promise.resolve().then(check).catch(() => null);
        if (value) {
            console.log(`ok  ${what}: ${JSON.stringify(value).slice(0, 100)}`);
            return value;
        }
        await sleep(200);
    }
    throw new Error(`timed out: ${what}`);
}

async function run() {
    const page = await until('window', async () => {
        const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
        return pages.find(p => p.url.startsWith('satranc://'));
    }, 60000);
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    const waiting = new Map();
    const errors = [];
    let id = 0;
    socket.onmessage = e => {
        const answer = JSON.parse(e.data);
        waiting.get(answer.id)?.(answer.result);
        if (answer.method === 'Runtime.consoleAPICalled' && answer.params.type === 'error') {
            errors.push(answer.params.args.map(arg => arg.value ?? arg.description).join(' '));
        }
    };
    const call = (method, params = {}) => new Promise(resolve => {
        waiting.set(++id, resolve);
        socket.send(JSON.stringify({ id, method, params }));
    });
    const js = async expression => (await call('Runtime.evaluate', { expression })).result?.value;
    const click = text => until(`click ${text}`, () => js(`(() => {
        const b = [...document.querySelectorAll('button')].find(b => b.innerText.includes(${JSON.stringify(text)}) && !b.disabled);
        b?.click();
        return Boolean(b);
    })()`));

    await call('Runtime.enable');
    await until('menu', () => js(`document.querySelector('.logo')?.innerText`));

    // As black, so that Stockfish has to open the game
    await click('Bilgisayara');
    await click('Siyah');
    await click('Oyunu');
    await until('Stockfish moved', () => js(`Boolean(document.querySelector('.last-to')) && document.querySelector('.turn-text').innerText`));
    // The game falls back to a simpler engine and logs an error
    if (errors.length) throw new Error(`console errors: ${errors.join('; ')}`);
    const { data } = await call('Page.captureScreenshot');
    writeFileSync(screenshot, Buffer.from(data, 'base64'));
    await click('Ana menü');

    await click('Çevrimiçi');
    await click('Oda kur');
    await click('Odayı aç');
    const address = await until('room address', () => js(`document.querySelector('.address')?.innerText`));
    const base = `http://127.0.0.1:${new URL(address).port}`;
    await until('game served to browsers', async () => (await (await fetch(base)).text()).includes('id="root"'));
    const { rooms } = await (await fetch(`${base}/api/r/rooms`)).json();
    await fetch(`${base}/api/r/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: rooms[0].id, name: 'Test' })
    });
    await until('network game started', () => js(`Boolean(document.querySelector('.board'))`));
}

let failed = false;
await run().catch(error => {
    console.error(error);
    failed = true;
});
child.kill();
process.exit(failed ? 1 : 0);
