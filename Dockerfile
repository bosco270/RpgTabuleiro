# ---------- 1) compila a tela (React) ----------
FROM node:22-alpine AS tela
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npx tsc --noEmit && npx vite build --outDir /saida/wwwroot --emptyOutDir

# ---------- 2) compila o servidor (C#) ----------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS servidor
WORKDIR /src
COPY server/ ./server/
RUN dotnet publish server/RpgTabuleiro.Server.csproj -c Release -o /saida/app

# ---------- 3) imagem final, só o necessário ----------
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=servidor /saida/app ./
COPY --from=tela /saida/wwwroot ./wwwroot
ENV ASPNETCORE_URLS=http://+:8080 \
    PastaDados=/data
VOLUME /data
EXPOSE 8080
ENTRYPOINT ["dotnet", "RpgTabuleiro.Server.dll"]
