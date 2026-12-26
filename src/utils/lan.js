// Client side of the room API in desktop/lan.py.
import { useCallback, useEffect, useRef, useState } from 'react';

const SESSION_KEY = 'satranc.lan';
const RETRY_MS = 1200;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Every answer is JSON; a failed request becomes { error: 'network' }
async function request(path, { body, signal, ...query } = {}) {
    const params = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== ''));
    try {
        const response = await fetch(`/api/${path}?${params}`, body && {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal
        } || { signal });
        return await response.json();
    } catch {
        return { error: 'network' };
    }
}

export const lanAvailable = async () => !(await request('lan/info')).error;
export const findRooms = () => request('lan/rooms');
export const roomsAt = host => request('r/rooms', { host });

export async function createRoom(options) {
    const server = await request('lan/host', { body: {} });
    if (server.error) return server;
    const room = await request('r/create', { host: server.host, body: options });
    return room.error ? room : { ...room, ...server };
}

export async function joinRoom(host, room, name) {
    const joined = await request('r/join', { host, body: { room, name } });
    return joined.error ? joined : { ...joined, host };
}

// The session survives a page reload, for example on a phone that slept
export function saveSession(session) {
    try {
        if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
        else sessionStorage.removeItem(SESSION_KEY);
    } catch {
        // Only the reload comfort is lost
    }
}

export function loadSession() {
    try {
        return JSON.parse(sessionStorage.getItem(SESSION_KEY));
    } catch {
        return null;
    }
}

// Follows a room. state is null until the first answer.
export function useRoom({ host, room, token }) {
    const [state, setState] = useState(null);
    const [connected, setConnected] = useState(true);
    const [gone, setGone] = useState(false);
    // Grows when our own moves were refused and the board must be rebuilt
    const [resets, setResets] = useState(0);
    const alive = useRef(true);

    useEffect(() => {
        const abort = new AbortController();
        alive.current = true;
        (async () => {
            let after = 0;
            while (!abort.signal.aborted) {
                const answer = await request('r/state', { host, room, token, after, signal: abort.signal });
                if (abort.signal.aborted) return;
                if (answer.error === 'gone') {
                    setGone(true);
                    return;
                }
                setConnected(!answer.error);
                if (answer.error) {
                    after = 0;
                    await sleep(RETRY_MS);
                } else {
                    after = answer.version;
                    setState({ ...answer, receivedAt: performance.now() });
                }
            }
        })();
        return () => {
            alive.current = false;
            abort.abort();
        };
    }, [host, room, token]);

    const act = useCallback(
        action => request('r/act', { host, body: { room, token, action } }),
        [host, room, token]
    );

    const sendMove = useCallback(async move => {
        while (alive.current) {
            const answer = await request('r/move', { host, body: { room, token, ...move } });
            if (answer.error !== 'network') {
                if (answer.error) setResets(n => n + 1);
                return;
            }
            await sleep(RETRY_MS);
        }
    }, [host, room, token]);

    return { state, connected, gone, resets, act, sendMove };
}

// Remaining seconds of both sides, counted on from the last server state
export function useRemoteClocks(state) {
    const [, tick] = useState(0);
    const running = Boolean(state?.seconds) && state.status === 'playing';
    useEffect(() => {
        if (!running) return undefined;
        const timer = setInterval(() => tick(n => n + 1), 200);
        return () => clearInterval(timer);
    }, [running]);

    if (!state) return { white: 0, black: 0 };
    const turn = state.moves.length % 2 ? 'black' : 'white';
    const left = color => {
        const used = running && color === turn ? performance.now() - state.receivedAt : 0;
        return Math.max(0, Math.ceil((state.clocks[color] - used) / 1000));
    };
    return { white: left('white'), black: left('black') };
}
