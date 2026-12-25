# Squarez

A two-player game for one screen. Open `index.html` in a browser to play. There is nothing to install or build.

## Rules

- Take turns to click an empty square. It becomes your colour.
- If your click fills the last gap in a 2×2 block, all four squares become yours, including any the other player had. One click can complete up to four blocks.
- The game ends when the board is full. Most squares wins.

The grid is 8×8 by default. **New game** offers any size from 3×3 to 12×12, player names, and who goes first.

## Styles

There are six graphic styles: Tiles (the one it opens with), Critters, Print, Stitch, Glass and Arcade. In all of them the players are blue and orange with different drawings, so the game never relies on colour alone.

## Code

| File | What it does |
| --- | --- |
| `game.js` | The rules, with no page code |
| `app.js` | The board, scores, animations and dialog |
| `styles.css` | Layout and shared behaviour |
| `styles/` | One `.js` (tile drawings) and one `.css` (colours and motion) for each graphic style |
| `art.js` | Makes the tile drawings available to the page |

Run the tests with `npm test` (Node 20 or later). They cover the rules and simulate three kinds of colour blindness to check that each style's two colours stay distinct.
