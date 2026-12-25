# Squarez

A two-player game for one screen. Open `index.html` in a browser to play. There is nothing to install or build.

## Rules

- Take turns to click an empty square. It becomes your colour.
- If your click fills the last gap in a 2×2 block, all four squares become yours, including any the other player had. One click can complete up to four blocks.
- The game ends when the board is full. Most squares wins.

The grid is 8×8 by default. **New game** offers any size from 3×3 to 12×12, player names, and who goes first.

## Windows program and LAN play

`Squarez.exe` is the same game as a program, with no installer. **LAN game** lets two people play from their own screens on the same network:

1. One player picks **Host a game**. If Windows asks about network access, choose **Allow**.
2. The other opens Squarez, picks **LAN game** and clicks the host's name. They can also type the address on the host's screen into any web browser, including on a phone.

If the other player can't connect, open "Allow an app through Windows Firewall" on the host's computer and tick Squarez. Anyone on the network can join while a game has a free place, so host on networks you trust.

## Look

The board is a panel of painted ceramic tiles whose patterns join up as an area grows. The players are blue and orange with different drawings, so the game never relies on colour alone.

## Code

| File | What it does |
| --- | --- |
| `game.js` | The rules, with no page code |
| `app.js` | The board, scores, animations and dialog |
| `lan.js` | Hosting and joining LAN games, used only by the program |
| `styles.css` | Layout and shared behaviour |
| `tiles.js` | The two tile drawings |
| `tiles.css` | Colours, board and tile motion |

`assets.go` and `desktop/` are the Windows program, written in Go. `desktop/build.sh` builds `dist/Squarez.exe` on any system with Go 1.24 or later, and `go test ./...` tests it. GitHub also builds it and tries it out on Windows after every push.

Run the game's tests with `npm test` (Node 20 or later). They cover the rules and simulate three kinds of colour blindness to check that the two colours stay distinct.
