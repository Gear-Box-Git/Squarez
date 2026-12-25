// Playing over a local network. Only the desktop program can host games, so this
// does nothing on a plain web page. The program marks the page it serves:
//   data-app="home"   its own window, which can host a game or join one
//   data-app="guest"  a page opened from a host, by a guest's copy or any browser
{
  const mode = document.documentElement.dataset.app;
  if (mode) {
    const $ = id => document.getElementById(id);
    const table = globalThis.SquarezTable;
    const dialog = $('lan');
    const SEAT = 'squarez-seat';
    const QUIET = 12000; // the program pings every 4 seconds

    // A guest who came from their own copy of Squarez brings along its port, to go
    // back to, and their name.
    const arrival = new URLSearchParams(location.hash.slice(1));
    const homePort = /^\d{2,5}$/.test(arrival.get('home') ?? '') ? arrival.get('home') : '';

    let token = '';
    let seat = 0;
    let latest = null; // the last state from the host
    let events = null;
    let watchdog = 0;
    let finding = 0;
    let part = ''; // which part of the dialog should be on show
    let sending = false;

    async function call(path, body) {
      let res;
      try {
        res = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      } catch {
        throw new Error("Can't reach the game. Check that both devices are on the same network.");
      }
      const out = await res.json().catch(() => null);
      if (!res.ok) throw new Error(sentence(out?.error ?? 'something went wrong'));
      return out;
    }
    const sentence = s => `${s[0].toUpperCase()}${s.slice(1)}.`;

    const remember = {
      get: key => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } },
      set: (key, value) => { try { localStorage.setItem(key, value); } catch {} },
      // Kept for this window, and for a new one if this gets closed.
      seat(value) {
        for (const store of ['sessionStorage', 'localStorage']) {
          try { value ? globalThis[store].setItem(SEAT, value) : globalThis[store].removeItem(SEAT); } catch {}
        }
      },
      lastSeat(store) { try { return globalThis[store].getItem(SEAT) ?? ''; } catch { return ''; } },
    };

    // ---- The connection to the game ----
    async function connect(newToken, newSeat) {
      if (newSeat === 1) addresses = await call('/api/addresses').catch(() => null) ?? [];
      token = newToken;
      seat = newSeat;
      remember.seat(token);
      listen();
    }

    function listen() {
      events?.close();
      events = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
      const alive = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(lost, QUIET);
      };
      alive();
      events.addEventListener('ping', () => {
        alive();
        call('/api/here', { token }).catch(() => {}); // so the other player knows we are
      });
      events.addEventListener('state', e => {
        alive();
        latest = JSON.parse(e.data);
        show();
      });
      events.addEventListener('closed', () => ended(mode === 'home' ? 'The game has closed.' : 'The host has closed the game.'));
      events.onerror = () => {
        if (latest) table.notice('Connection lost. Trying again…');
        // The browser retries a dropped connection by itself, but not a refused one.
        if (events.readyState === EventSource.CLOSED) lost();
      };
    }

    // Finds out whether the game is still there, then reconnects or gives up.
    async function lost() {
      clearTimeout(watchdog);
      events?.close();
      if (!token) return;
      if (latest) table.notice('Connection lost. Trying again…');
      const asked = token;
      let room;
      try {
        const stop = new AbortController();
        setTimeout(() => stop.abort(), 5000);
        const res = await fetch(`/api/room?token=${encodeURIComponent(token)}`, { signal: stop.signal });
        room = res.ok ? await res.json() : { seat: 0 };
      } catch {
        if (token === asked) watchdog = setTimeout(lost, 2000);
        return;
      }
      if (token !== asked) return;
      if (room.seat) listen();
      else ended(mode === 'home' ? 'The game has closed.' : 'This game has ended, or someone else has taken your place.');
    }

    function disconnect() {
      clearTimeout(watchdog);
      events?.close();
      events = null;
      token = '';
      remember.seat('');
    }

    // The board stays up so the players can still see it.
    function ended(message) {
      disconnect();
      if (latest) {
        table.notice(message);
        table.freeze();
        $('setup-open').hidden = true;
        $('leave').textContent = 'Back';
      } else {
        openLobby(message);
      }
    }

    function show() {
      const { names, here } = latest;
      const other = 2 - seat; // index of the other player in the lists
      const waiting = !names[1];
      if (waiting) {
        if (part !== 'waiting') openDialog('waiting');
      } else {
        closeDialog();
      }
      $('leave').hidden = false;
      $('leave').textContent = mode === 'home' ? 'End game' : 'Leave';
      $('lan-open').hidden = true;
      table.online({ ...latest, seat });
      table.notice(waiting || here[other] ? '' : `${names[other]} has gone. Waiting for them to come back${seat === 1 ? `, or for someone else to join at ${bare(addresses[0] ?? '')}` : ''}.`);
    }

    // What the board does when it's part of a network game.
    const act = (path, body) => call(path, { token, ...body }).catch(e => table.notice(e.message));
    // One move at a time, so a double-click doesn't count as a second, wrong move.
    table.onPlay = async (index, number) => {
      if (sending || !token) return;
      sending = true;
      await call('/api/play', { token, index, number }).catch(() => { if (token) show(); });
      sending = false;
    };
    table.onAgain = () => act('/api/again', { round: latest.round });
    table.onRestart = setup => act('/api/restart', setup);

    // ---- The dialog ----
    let addresses = [];
    const bare = url => url.replace('http://', '');
    const say = message => { $('lan-problem').textContent = message; };

    function openDialog(name) {
      part = name;
      say('');
      for (const id of ['lobby', 'waiting', 'arrive']) $(`lan-${id}`).hidden = id !== part;
      if (!dialog.open) dialog.showModal();
      if (part === 'waiting') showAddresses();
      clearTimeout(finding);
      if (part === 'lobby') find();
    }

    function closeDialog() {
      part = '';
      clearTimeout(finding);
      if (dialog.open) dialog.close();
    }

    function openLobby(message = '') {
      if (mode === 'guest') {
        greet(message);
        return;
      }
      for (const id of ['cols', 'rows']) $(`lan-${id}`).value = table.size()[id];
      $('lan-name').value = remember.get('squarez-name');
      openDialog('lobby');
      say(message);
    }

    function showAddresses() {
      const [first, ...rest] = addresses;
      $('lan-address').textContent = first ? bare(first) : 'This computer is not on a network';
      $('lan-more').hidden = !rest.length;
      $('lan-more').textContent = `If that doesn't work, try ${rest.map(bare).join(' or ')}.`;
      $('lan-hosting').textContent = `“${latest?.names[0] ?? 'Your'}”`;
    }

    // Keeps the list of games fresh for as long as it's on show.
    async function find() {
      const games = await call('/api/search').catch(() => null);
      if (part !== 'lobby') return;
      const list = (games ?? []).map(g => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.address = g.address;
        const name = document.createElement('strong');
        name.textContent = g.name;
        b.append(name, ` ${g.cols}×${g.rows}${g.open ? '' : ', full'}`);
        return b;
      });
      const key = JSON.stringify(games);
      if ($('lan-games').dataset.key !== key) { // don't pull a button from under the mouse
        $('lan-games').dataset.key = key;
        $('lan-games').replaceChildren(...list);
        $('lan-none').hidden = list.length > 0;
      }
      finding = setTimeout(find, 1500);
    }

    // Joining means opening the host's own page, so both players always have the
    // same version of the game.
    async function goTo(address) {
      let to = address.trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
      if (!to) {
        say('Type the address shown on the other computer, such as 192.168.1.5:47900.');
        return;
      }
      if (!to.includes(':')) to += ':47900';
      const name = $('lan-name').value.trim();
      remember.set('squarez-name', name);
      say('Joining…');
      try {
        await call('/api/check', { to });
      } catch (e) {
        say(e.message);
        return;
      }
      if (part !== 'lobby') return; // cancelled in the meantime
      location.href = `http://${to}/#${new URLSearchParams({ home: location.port, name })}`;
    }

    async function host() {
      const name = $('lan-name').value.trim();
      remember.set('squarez-name', name);
      say('');
      $('lan-host').disabled = true;
      try {
        const setup = { cols: Number($('lan-cols').value), rows: Number($('lan-rows').value), first: Number($('lan-first').value) };
        const { token: mine } = await call('/api/host', { name, ...setup });
        latest = null;
        await connect(mine, 1);
      } catch (e) {
        say(e.message);
      }
      $('lan-host').disabled = false;
    }

    // A guest's first sight of the game.
    async function greet(message = '') {
      openDialog('arrive');
      say(message);
      $('lan-guest').value ||= arrival.get('name') || remember.get('squarez-name');
      try {
        const room = await call('/api/room');
        $('lan-invite').textContent = `Join ${room.host} for a game (${room.cols}×${room.rows}).`;
        if (!room.open) say('This game already has two players.');
      } catch (e) {
        $('lan-invite').textContent = '';
        say(e.message);
      }
    }

    async function join() {
      const name = $('lan-guest').value.trim();
      remember.set('squarez-name', name);
      say('');
      try {
        const { token: mine } = await call('/api/join', { name });
        latest = null;
        connect(mine, 2);
      } catch (e) {
        say(e.message);
      }
    }

    async function leave() {
      const was = token;
      disconnect();
      latest = null;
      if (mode === 'guest') {
        // Doesn't wait for an answer, as the host may be out of reach.
        if (was) navigator.sendBeacon('/api/leave', new Blob([JSON.stringify({ token: was })], { type: 'application/json' }));
        if (homePort) goHome();
        else greet('You have left the game.');
        return;
      }
      if (was) await call('/api/stop', { token: was }).catch(() => {});
      closeDialog();
      $('setup-open').hidden = false;
      $('leave').hidden = true;
      $('lan-open').hidden = false;
      table.offline();
    }

    const goHome = () => { location.href = `http://127.0.0.1:${homePort}/`; };

    // ---- Setting up ----
    for (const id of ['cols', 'rows']) $(`lan-${id}`).append(...[...$(id).options].map(o => new Option(o.text, o.value)));
    $('lan-open').addEventListener('click', () => openLobby());
    $('leave').addEventListener('click', leave);
    $('lan-host').addEventListener('click', host);
    $('lan-go').addEventListener('click', () => goTo($('lan-to').value));
    $('lan-games').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) goTo(b.dataset.address);
    });
    $('lan-join').addEventListener('click', join);
    $('lan-close').addEventListener('click', closeDialog);
    $('lan-back').addEventListener('click', goHome);
    $('lan-back').hidden = !homePort;
    $('lan-cancel').addEventListener('click', leave);
    $('lan-form').addEventListener('submit', e => e.preventDefault());
    $('lan-form').addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.matches('input')) return;
      e.preventDefault();
      if (e.target.id === 'lan-guest') join();
      if (e.target.id === 'lan-to') goTo(e.target.value);
    });
    // Escape closes the lobby, but mustn't hide the only way forward or leave a
    // game open unseen. Browsers only let a page refuse a few times, so reopen it.
    dialog.addEventListener('cancel', e => {
      if (part !== 'lobby') e.preventDefault();
    });
    dialog.addEventListener('close', () => {
      if (part === 'lobby') closeDialog();
      else if (part && !dialog.open) dialog.showModal();
    });

    async function begin() {
      if (mode === 'home') {
        new EventSource('/api/alive'); // tells the program this window is open
        $('lan-open').hidden = false;
      } else {
        history.replaceState(null, '', location.pathname + (homePort ? `#home=${homePort}` : ''));
        $('undo').hidden = $('setup-open').hidden = true;
      }
      // After a refresh, or in a new window once the old one has closed, sit back
      // down in the same seat. The program itself remembers the host's.
      const same = remember.lastSeat('sessionStorage');
      const last = same || (mode === 'guest' ? remember.lastSeat('localStorage') : '');
      const room = (last || mode === 'home') && await call(`/api/room?token=${encodeURIComponent(last)}`).catch(() => null);
      if (room?.seat && (same || room.deserted)) connect(room.token, room.seat);
      else if (mode === 'guest') arrival.has('name') ? join().then(() => { if (!token) greet($('lan-problem').textContent); }) : greet();
    }
    if (arrival.has('name')) $('lan-guest').value = arrival.get('name');
    begin();
  }
}
