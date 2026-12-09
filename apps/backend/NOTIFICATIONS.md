# Maintenance et notifications

## Maintenance hors SQL

Le service ne lit et n’écrit plus `site_state`. Son état est dans `apps/backend/data/site-state.json` en local, `/app/data/site-state.json` dans Docker. `SITE_STATE_FILE` permet de choisir un autre chemin. Le volume nommé `site-state` est monté aussi pendant les migrations.

```json
{
  "maintenance": { "enabled": false, "message": "" },
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

L’Admin modifie ce fichier sans redémarrage : écritures sérialisées, fichier temporaire synchronisé puis renommage atomique, mémoire actualisée uniquement après succès. Une modification manuelle valide est détectée sous environ deux secondes. Un fichier invalide au démarrage fait échouer le démarrage ; à chaud, l’état précédent est conservé et une erreur est journalisée.

La migration `1796521200000` récupère l’ancien état de maintenance uniquement si aucun fichier n’existe. Elle transfère aussi les annonces SQL dans l’historique des notifications. Appliquer les migrations **avant** de démarrer la nouvelle version. L’ancienne table est conservée pour faciliter un retour arrière, mais n’est plus consultée à l’exécution.

Ce stockage vise **un seul backend**. Plusieurs processus/instances nécessitent un coordinateur partagé ; le fichier surveillé n’est pas un verrou distribué.

L’authentification dépend toujours de SQL. Pour une panne SQL ou un backend arrêté, le reverse proxy doit fournir sa propre page 503 : voir `deploy/nginx-maintenance.conf.example`. Le backend doit pouvoir démarrer avec une base saine pour fournir l’application normale.

## Notifications

- Nouvelle mini-app `/apps/notifications` : historique, filtre non lu et marquage de tout l’historique actif comme lu.
- L’Admin publie depuis **Notifications**, avec titre, message, niveau, expiration facultative et option modale.
- Chaque compte a son propre état de lecture en SQL (`notification_read`), partagé entre ses sessions/appareils. Aucun état de lecture n’est limité à `sessionStorage`.
- Les notifications globales sont visibles par tous les comptes, y compris les comptes créés après leur publication.
- Les notifications actives marquées `showModal` s’affichent une à une à l’ouverture de l’application lorsqu’elles ne sont pas lues. Une fenêtre déjà ouverte est respectée.
- Fermer/confirmer la modale enregistre la lecture. En cas d’erreur réseau, elle reste ouverte avec une erreur et peut être réessayée. La notification reste consultable après lecture.
- L’expiration retire la notification du compteur et de la file de modales ; elle reste dans l’historique. Une suppression par un administrateur la retire pour tous les comptes.
- Les changements sont diffusés par WebSocket. Un rafraîchissement au focus, à la reconnexion et chaque minute gère aussi les expirations.
- Le contenu est du texte brut, jamais injecté comme HTML. Publication/suppression réservées aux administrateurs ; les lectures sont toujours liées au compte authentifié.
