import type en from './en';

export default {
    admin: {
        title: 'Benutzerverwaltung',
        adminOnly: 'Nur Administratoren',
        users: 'Benutzer',
        statusLabel: 'Kontostatus',
        status: {
            all: 'Alle Konten',
            active: 'Aktiv',
            disabled: 'Deaktiviert',
        },
        disableAccount: 'Konto deaktivieren',
        disableHelp:
            'Deaktivierte Benutzer können sich nicht anmelden. Alle bestehenden Sitzungen werden widerrufen.',
        selfDisableWarning: 'Wenn du dein eigenes Konto deaktivierst, verlierst du sofort den Zugriff.',
        searchLabel: 'Benutzer suchen',
        searchPlaceholder: 'Benutzername, Anzeigename oder genaue ID…',
        search: 'Suchen',
        refresh: 'Aktualisieren',
        noUsers: 'Keine Benutzer gefunden',
        results_one: '{{count}} Benutzer',
        results_other: '{{count}} Benutzer',
        editUser: '{{username}} bearbeiten',
        displayName: 'Anzeigename',
        flagsTitle: 'Berechtigungen / Flags',
        flags: {
            ADMIN: 'Administrator',
        },
        flagValue: 'Flags: {{value}}',
        member: 'Benutzer',
        selfDemoteWarning:
            'Wenn du deine Administratorberechtigung entfernst, verlierst du sofort den Zugriff auf diese Seite.',
        confirmDelete: '{{username}} löschen?',
        deleteWarning:
            'Das Konto, seine Aufgaben und Sitzungen werden sofort und endgültig gelöscht. Dies kann nicht rückgängig gemacht werden. Beim Löschen deines eigenen Kontos wirst du abgemeldet.',
        updated: 'Benutzer aktualisiert.',
        deleted: 'Benutzer endgültig gelöscht.',
        pagination: 'Benutzerseiten',
        previous: 'Zurück',
        next: 'Weiter',
        page: 'Seite {{page}} von {{total}}',
        confirmDeletion: 'Löschung bestätigen',
    },
} satisfies typeof en;
