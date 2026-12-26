import { useEffect, useState } from 'react';
import { createRoom, findRooms, joinRoom, lanAvailable, roomsAt } from '../utils/lan';
import { ColorPicker, TIME_OPTIONS, TimePicker } from './SetupPickers';
import Icon from './Icon';
import Piece from './Piece';
import './Lan.css';

const NAME_KEY = 'satranc.name';
const REFRESH_MS = 1500;
const ERRORS = {
    network: 'Bağlanılamadı. İki cihaz aynı ağda mı? Oda kuran bilgisayarın güvenlik duvarı 8765 portuna izin veriyor mu?',
    address: 'Adres geçerli değil. Örnek: 192.168.1.5',
    gone: 'Bu oda artık yok.',
    taken: 'Bu odaya başka biri katıldı.',
    full: 'Şu anda çok fazla oda açık.'
};
const errorText = code => ERRORS[code] || 'Bir şeyler ters gitti, tekrar dene.';
const timeName = seconds => TIME_OPTIONS.find(t => t.seconds === seconds)?.name || `${Math.round(seconds / 60)} dk`;
const COLOR_NAMES = { white: 'Beyaz olursun', black: 'Siyah olursun', random: 'Rengin kurayla' };

function loadName() {
    try {
        return localStorage.getItem(NAME_KEY) || '';
    } catch {
        return '';
    }
}

function RoomRow({ room, onJoin, disabled }) {
    return (
        <li className="room-row">
            <Piece color={room.color === 'black' ? 'black' : 'white'} type="king" shape="short" />
            <span>
                <span className="choice-name">{room.name}</span>
                <span className="choice-desc">{timeName(room.seconds)}, {COLOR_NAMES[room.color].toLocaleLowerCase('tr')}</span>
            </span>
            <button className="btn small primary" disabled={disabled} onClick={() => onJoin(room)}>Katıl</button>
        </li>
    );
}

export default function LanLobby({ onBack, onSession }) {
    const [view, setView] = useState('list'); // list, create
    const [available, setAvailable] = useState(true);
    const [rooms, setRooms] = useState([]);
    const [name, setName] = useState(loadName);
    const [address, setAddress] = useState('');
    const [timeControl, setTimeControl] = useState('rapid10');
    const [color, setColor] = useState('random');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        const refresh = async () => {
            const found = await findRooms();
            if (active && found.rooms) setRooms(found.rooms);
        };
        lanAvailable().then(ok => active && setAvailable(ok));
        refresh();
        const timer = setInterval(refresh, REFRESH_MS);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, []);

    const rename = value => {
        setName(value);
        try {
            localStorage.setItem(NAME_KEY, value);
        } catch {
            // The name is only remembered as a comfort
        }
    };

    const run = async task => {
        setBusy(true);
        setError('');
        const result = await task();
        setBusy(false);
        if (result.error) setError(errorText(result.error));
        else onSession(result);
    };

    const join = room => run(() => joinRoom(room.host, room.id, name));
    const joinAddress = e => {
        e.preventDefault();
        run(async () => {
            const host = address.trim();
            const found = await roomsAt(host);
            if (found.error) return found;
            return found.rooms.length ? joinRoom(host, found.rooms[0].id, name) : { error: 'gone' };
        });
    };
    const create = () => run(() => createRoom({
        name, color, seconds: TIME_OPTIONS.find(t => t.id === timeControl).seconds
    }));

    if (!available) {
        return (
            <>
                <h2 className="window-title">Çevrimiçi</h2>
                <p className="lan-text">Ağ oyunu için oyunu masaüstü uygulamasından ya da oda kuran bilgisayarın adresinden aç.</p>
                <div className="setup-actions"><button className="btn" onClick={onBack}><Icon name="back" />Geri</button></div>
            </>
        );
    }

    return (
        <>
            <h2 className="window-title">{view === 'create' ? 'Oda kur' : 'Çevrimiçi'}</h2>
            <section>
                <h3><label htmlFor="player-name">Adın</label></h3>
                <input id="player-name" className="field" value={name} maxLength={16} placeholder="Oyuncu" autoComplete="off" onChange={e => rename(e.target.value)} />
            </section>

            {view === 'create' ? (
                <>
                    <ColorPicker value={color} onChange={setColor} />
                    <TimePicker value={timeControl} onChange={setTimeControl} />
                </>
            ) : (
                <>
                    <section>
                        <h3>Ağdaki odalar</h3>
                        <ul className="room-list">
                            {rooms.map(room => <RoomRow key={room.id} room={room} disabled={busy} onJoin={join} />)}
                            {!rooms.length && <li className="room-empty">Oda aranıyor<span className="dots" /></li>}
                        </ul>
                    </section>
                    <form className="address-form" onSubmit={joinAddress}>
                        <h3><label htmlFor="room-address">Listede yoksa adresini yaz</label></h3>
                        <div className="address-row">
                            <input id="room-address" className="field" value={address} placeholder="192.168.1.5" autoComplete="off" onChange={e => setAddress(e.target.value)} />
                            <button className="btn small" disabled={busy || !address.trim()}>Bağlan</button>
                        </div>
                    </form>
                </>
            )}

            {error && <p className="lan-error" role="alert">{error}</p>}
            <div className="setup-actions">
                <button className="btn" onClick={() => { setError(''); view === 'create' ? setView('list') : onBack(); }}><Icon name="back" />Geri</button>
                {view === 'create'
                    ? <button className="btn primary" disabled={busy} onClick={create}><Icon name="check" />Odayı aç</button>
                    : <button className="btn primary" onClick={() => { setError(''); setView('create'); }}><Icon name="home" />Oda kur</button>}
            </div>
        </>
    );
}
