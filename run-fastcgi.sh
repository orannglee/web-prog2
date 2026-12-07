#!/bin/sh
set -eu
cd "$(dirname "$0")"
./build.sh
cd build
exec java -DFCGI_PORT=48868 -cp ".:../fastcgi-lib.jar" Main
