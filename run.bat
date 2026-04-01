@echo off
title Portfolio - Iniciando...
echo =============================================
echo   Portfolio - Iniciando servidor...
echo =============================================
echo.

cd /d "%~dp0"

where python >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Python nao encontrado. Instale Python 3.8+ e tente novamente.
    pause
    exit /b 1
)

pip show fastapi >nul 2>&1
if errorlevel 1 (
    echo Instalando dependencias pela primeira vez...
    pip install -r requirements.txt
    echo.
)

echo Servidor rodando em: http://localhost:8000
echo Abrindo navegador...
echo Pressione Ctrl+C para parar o servidor.
echo.

start "" "http://localhost:8000"

title Portfolio - Rodando em http://localhost:8000
python -m uvicorn main:app --host 0.0.0.0 --port 8000
pause
