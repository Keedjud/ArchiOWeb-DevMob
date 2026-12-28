# api

API REST du projet (Express + MongoDB), déployée sur Render. Cours ArchiOWeb.

## Lancer l'API en local

Depuis la racine du repo :

```bash
docker compose up -d
cd api
npm install
npm run dev
```

L'API répond sur http://localhost:3000/api/v1 (toutes les routes sont préfixées par `/api/v1`).

La documentation interactive (Swagger UI) est sur http://localhost:3000/api-docs. Elle affiche `docs/doc.yaml`, lu au démarrage : relancer l'API après une modification de ce fichier.

## Lancer les tests

Les tests utilisent le test runner de Node.js et [SuperTest](https://github.com/forwardemail/supertest), sur une base séparée (`bomb-test`, voir `.env.test`), vidée avant chaque test. MongoDB doit tourner (`docker compose up -d`).

```bash
npm test
```

Le rapport de couverture s'affiche à la fin. Chaque route est livrée avec ses tests (cas qui marche et chaque erreur) dans la même PR. Un test se trouve dans `tests/` et ne fait qu'une seule requête.

## Variables d'environnement

Toute la configuration est lue dans `config.js`. Pour changer une valeur en local, copier `.env.example` en `.env` : `npm run dev` le charge automatiquement.

| Variable       | Rôle                                           | Par défaut                                   |
| -------------- | ---------------------------------------------- | -------------------------------------------- |
| `DATABASE_URL` | URL de connexion MongoDB                       | `mongodb://127.0.0.1/bomb`                   |
| `PORT`         | Port d'écoute du serveur                       | `3000`                                       |
| `JWT_SECRET`   | Secret qui signe les tokens d'authentification | secret de dev, **obligatoire en production** |
| `NODE_ENV`     | `production` sur Render, `test` pour les tests | `development`                                |

Sur Render, `NODE_ENV=production` et `JWT_SECRET` (une longue chaîne aléatoire) doivent être définis : sans `JWT_SECRET`, l'API refuse de démarrer en production.

## Déploiement

L'API de production est accessible sur https://bomb-api-r1z2.onrender.com.

Render déploie automatiquement la branche `main` (dossier racine `api`). Un changement qui ne touche que `docs/doc.yaml` ne déclenche un déploiement que si ce chemin est ajouté aux _build filters_ du service. La base de production est sur MongoDB Atlas ; son URL est définie dans la variable `DATABASE_URL` de Render.

En offre gratuite, Render met le service en veille après 15 minutes sans requête : la première requête après une pause peut prendre environ une minute.

Pour développer, chacun utilise sa base MongoDB locale (`docker compose up -d`), jamais la base de production.
