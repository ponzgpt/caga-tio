# Caga Tió — Arcade de Nadal

Mini joc web arcade sobre el **Caga Tió**, el tronc de Nadal català. 90 segons, tres "nits",
un tronc: alimenta'l amb mandarines, toca'l al ritme just i recull torrons. Compte amb les
arengades — que són salades.

## Mecànica

Bucle de dos temps que es repeteix:

1. **Alimentar** — toca les mandarines que suren per omplir la barra de *panxa*.
2. **Tocar** — quan la panxa és plena apareix la barra de ritme. Prem `ESPai` (o clica)
   quan el marc creua la zona daurada.

| Resultat | Zona | Puntuació |
|---|---|---|
| Perfecte | franja daurada | 150 × multiplicador de combo |
| Bo | franja verda | 80 × multiplicador de combo |
| Fallat | fora | −40 i una **arengada** |

Mantenir combo puja el multiplicador (fins a ×3). Tres arengades et deixen el Tió emprenyat
i et bloquegen 1,8 s.

90 segons, tres rondes de 30 s amb el marc cada cop més ràpid. Rangs finals: *Aprenent de
cagador* → *Tió en pràctica* → *Mestre Tió* → *Llegenda del Caga Tió*.

## Stack

HTML + CSS + JavaScript vanilla, tot en un `index.html` (≈28 KB, sense dependències, sense
xarxa). Canvas 2D, WebAudio per als efectes **i per a la música procedural** (melodia i baix
sintetitzats en directe, cap fitxer d'àudio), suport de punter i teclat (mòbil inclòs).

## Controls

- **Tocar / clicar** — alimentar i tocar el Tió.
- **ESPai** — tocar quan la barra de ritme és a la zona.
- **M** o la icona ♪ (baix a l'esquerra) — silenciar la música.
- `?debug=1` a la URL exposa `window.__game()` per inspeccionar l'estat.

## Desenvolupament local

```bash
cd /opt/data/projects/caga-tio
python3 -m http.server 8080
# obre http://localhost:8080
```

## Deploy

Nginx Alpine en un servei de Docker Swarm, darrere de Traefik (Dokploy) a
`https://caga-tio.technoir.cloud`. El `Dockerfile` només copia estàtics.

```bash
rsync -az --delete --exclude .git --exclude .venv ./ syl@72.61.146.220:~/apps/caga-tio/
ssh syl@72.61.146.220 'cd ~/apps/caga-tio && sudo docker build -t caga-tio:latest .'
```

## Llicència

MIT.
