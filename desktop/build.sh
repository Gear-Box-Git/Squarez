#!/bin/sh
# Builds dist/Squarez.exe for 64-bit Windows, from any system with Go installed.
set -e
cd "$(dirname "$0")"
go run github.com/tc-hib/go-winres@v0.3.3 make --in winres.json --arch amd64 # icon and version details
cd ..
mkdir -p dist
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o dist/Squarez.exe ./desktop
echo "Built dist/Squarez.exe"
