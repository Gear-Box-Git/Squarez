//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"runtime"
)

func openWindow(url, _ string) (windowed bool, exited <-chan struct{}) {
	opener := "xdg-open"
	if runtime.GOOS == "darwin" {
		opener = "open"
	}
	if exec.Command(opener, url).Start() != nil {
		fmt.Println("Open", url, "in your browser to play Squarez.")
	}
	return false, make(chan struct{})
}

func showError(text string) { fmt.Fprintln(os.Stderr, text) }
