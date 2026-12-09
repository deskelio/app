# E-mails de compte

`MAIL_TYPE` accepte `SMTP` ou `LOG`. Si la variable est absente ou vide, le mode `LOG` est utilisé : le destinataire, le sujet et le contenu de l’e-mail sont écrits dans les logs du backend, sans connexion SMTP. `APP_URL` reste nécessaire pour construire le lien.

Attention : en mode `LOG`, les logs contiennent les liens secrets de réinitialisation et de vérification. Restreindre leur accès. Utiliser `SMTP` pour envoyer réellement les e-mails en production.

Configurer dans l’environnement du backend (ou `.env.prod` en production) pour envoyer les e-mails :

```dotenv
MAIL_TYPE=SMTP
APP_URL=https://deskelio.example
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=utilisateur
SMTP_PASSWORD=secret
SMTP_FROM=Deskelio <noreply@example.com>
```

`APP_URL` est l’origine publique du frontend, sans slash final. Pour le port 465, utiliser `SMTP_SECURE=true`. Sur le port 587, STARTTLS est obligatoire. La configuration est validée au démarrage : `APP_URL` est obligatoire dans les deux modes ; `SMTP_HOST` et `SMTP_FROM` sont obligatoires en mode `SMTP`. Si ces paramètres manquent, le backend refuse de démarrer. Ne pas committer les identifiants SMTP.

Appliquer la migration avant de redémarrer le backend :

- Développement : `pnpm --filter @deskelio/backend db:migrate`
- Production, après compilation : `pnpm --filter @deskelio/backend db:migrate:prod`

## Parcours

- Connexion → « Mot de passe oublié ? » → saisie de l’e-mail → lien valable 30 minutes → nouveau mot de passe et confirmation. Toutes les sessions sont révoquées.
- Paramètres → Compte → « Vérifier mon adresse e-mail » → lien valable 24 heures → confirmation explicite. Le compte reçoit `UserFlags.VERIFIED` (valeur 2).
- Un changement d’adresse retire ce flag et invalide les liens existants. Un changement de mot de passe invalide les liens de réinitialisation.

Les liens sont à usage unique ; seul leur SHA-256 est stocké. Les nouveaux liens utilisent le paramètre `?token=…`, conservé dans la barre d’adresse pour permettre l’actualisation avant confirmation. Les liens en `#…` ne sont pas acceptés. Attention : les paramètres de requête peuvent apparaître dans les logs HTTP du frontend ou du proxy ; masquer le paramètre `token` dans ces logs et ne pas partager ces URL. Aucun token n’est renvoyé par l’API. En mode `SMTP`, il n’est pas journalisé ; en mode `LOG`, le lien complet est volontairement écrit dans les logs. Les demandes sont limitées par IP. Chaque nouvelle demande éligible remplace immédiatement le lien existant pour ce compte et ce type de lien : seul le dernier lien reste valide. La réponse à une demande de réinitialisation ne révèle pas l’existence du compte.

Vérifier les deux parcours en récupérant les liens dans les logs en mode `LOG`, puis avec un vrai serveur SMTP en mode `SMTP`.
