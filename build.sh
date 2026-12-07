#!/bin/sh
set -eu
cd "$(dirname "$0")"
rm -rf build
mkdir -p build
javac --release 17 -encoding UTF-8 -cp fastcgi-lib.jar -d build src/Main.java
echo "Сборка завершена: build/Main.class"
