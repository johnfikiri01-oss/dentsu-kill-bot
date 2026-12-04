# Correctifs dentsu-kill-bot — base `711c213`

18 corrections, sans réécriture ni changement de structure.
Les commandes de bug ont déjà été retirées par toi : rien n'a été réintroduit.

## Option A — remplacer les fichiers

Copier dans la racine du dépôt : `out/case.js`, `out/pair.js`, `out/server.js`,
`out/package.json`, `out/package-lock.json`. Puis `npm ci` et `npm test`.

## Option B — appliquer les diffs

Testés avec `git apply --check` sur `main` (`711c213`) :

```sh
git apply out/package-lock.json.diff
git apply out/package.json.diff
git apply out/server.js.diff
git apply out/pair.js.diff
git apply out/case.js.diff
```

## Variable d'environnement

`PAIR_SECRET` (recommandé) : si définie, `/api/pair` et `/api/status` exigent
le header `x-pair-secret` ou `?secret=`. Sans elle, comportement inchangé.
Sur Render : ajouter la variable, puis utiliser la page avec `?secret=...`.

## Vérifications faites

- `node --check` sur 30 fichiers : 0 erreur
- ESLint `no-undef` : 27 erreurs avant, 0 après
- `npm ci` + `npm test` sur un clone neuf patché : OK
- `.menu`, `.owner`, `.addprem`, `.delprem`, `.self` : testés par simulation
- Routes HTTP : 401 sans secret, 202/200 avec
