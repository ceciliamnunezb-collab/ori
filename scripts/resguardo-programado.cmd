@echo off
rem Resguardo automático de la base de Ori, para el Programador de tareas de Windows.
rem Deja la salida de cada corrida en resguardos\registro.log
cd /d "%~dp0.."
if not exist resguardos mkdir resguardos
echo ==== %date% %time% >> resguardos\registro.log
call npm run resguardo >> resguardos\registro.log 2>&1
