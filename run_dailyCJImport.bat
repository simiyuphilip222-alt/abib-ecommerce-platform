@echo off
REM --- Navigate to project directory ---
cd C:\Users\Administrator\Documents\ABIB_backend

REM --- Run daily CJ import script ---
node imports\dailyCJImport.js >> logs\daily_import_log.txt 2>&1