// Package squarez holds the game's page, so the desktop program can carry it
// inside the .exe. The program itself is in desktop/.
package squarez

import "embed"

//go:embed index.html *.css *.js fonts
var Files embed.FS
