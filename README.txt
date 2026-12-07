WEB LAB 2 — ИНСТРУКЦИЯ ПО СБОРКЕ И ЗАПУСКУ (вариант: X — Text, Y и R — Checkbox)

1. Допустимые значения:
   X: текстовое поле, число от -3 до 3 включительно, до 2 знаков после точки;
   Y: чекбокс, одно из -5, -4, -3, -2, -1, 0, 1, 2, 3;
   R: чекбокс, одно из 1, 2, 3, 4, 5.
   Чекбоксы Y и R работают как единичный выбор (отметка одного снимает остальные).

2. Копирование на Helios (из папки с проектом):
   scp -r -P 2222 web2 s505080@helios.cs.ifmo.ru:~/
   (логин и порт замени на свои)

3. Сборка (нужна Java 17, скрипт компилирует с --release 17):
   cd ~/web2
   ./build.sh

4. Запуск FastCGI (в отдельном сеансе, например в screen/tmux, или через nohup):
   cd ~/web2
   ./run-fastcgi.sh
   Скрипт всегда пересобирает проект. FastCGI слушает localhost:48868.
   Фоновый запуск: nohup ./run-fastcgi.sh > fcgi.log 2>&1 &

5. Apache:
   В src/httpd-conf-temlpate.conf порт Apache — 48867, порт FastCGI — 48868.
   Замени /home/studs/s505080 на свой путь, если логин другой.
   Создай каталоги httpd-root/www, httpd-root/fcgi-bin, httpd-root/mutex-dir.
   Скопируй index.html, script.js и styles.css в httpd-root/www.
   Запуск: httpd -f ~/web2/src/httpd-conf-temlpate.conf
   Открой: http://helios.cs.ifmo.ru:48867/

6. API:
   GET    /fcgi-bin/hello-world.jar — получить историю;
   POST   /fcgi-bin/hello-world.jar (x, y, r в теле, application/x-www-form-urlencoded) — проверить точку;
   DELETE /fcgi-bin/hello-world.jar — очистить историю.
   Ответы — JSON; ошибки валидации приходят со статусом 400.

Примечание: Apache и FastCGI используют разные порты намеренно:
48867 — HTTP, 48868 — внутреннее соединение Apache с FastCGI.
История хранится в памяти процесса FastCGI и очищается при его перезапуске.
