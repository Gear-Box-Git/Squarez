package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

// openWindow shows the page in a plain window, without tabs or an address bar,
// using Edge (part of Windows) or Chrome. If neither is there it opens the
// default browser and returns false. exited closes when the window's browser ends.
func openWindow(url, profile string) (windowed bool, exited <-chan struct{}) {
	done := make(chan struct{})
	data, err := os.UserCacheDir()
	if err != nil {
		data = os.TempDir()
	}
	for _, browser := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
		for _, base := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
			path := filepath.Join(os.Getenv(base), browser)
			if _, err := os.Stat(path); err != nil {
				continue
			}
			cmd := exec.Command(path, "--app="+url, "--user-data-dir="+filepath.Join(data, "Squarez", profile),
				"--window-size=1180,860", "--no-first-run", "--no-default-browser-check", "--disable-background-mode")
			if cmd.Start() == nil {
				go func() {
					cmd.Wait()
					close(done)
				}()
				return true, done
			}
		}
	}
	if exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start() != nil {
		showError("Open " + url + " in your browser to play Squarez.")
	}
	return false, done
}

func showError(text string) {
	box := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString("Squarez")
	box.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x10)
}
