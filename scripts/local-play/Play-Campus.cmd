@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 && goto node
where py >nul 2>&1 && goto py
python play.py
goto done
:node
node play.cjs
goto done
:py
py -3 play.py
:done
if errorlevel 1 pause
