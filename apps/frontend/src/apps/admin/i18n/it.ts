import type en from './en';

export default {
    admin: {
        title: 'Amministrazione utenti',
        adminOnly: 'Solo amministratori',
        users: 'Utenti',
        statusLabel: 'Stato dell’account',
        status: {
            all: 'Tutti gli account',
            active: 'Attivi',
            disabled: 'Disabilitati',
        },
        disableAccount: 'Disabilita account',
        disableHelp:
            'Gli utenti disabilitati non possono accedere. Tutte le sessioni esistenti vengono revocate.',
        selfDisableWarning: 'Disabilitare il tuo account bloccherà immediatamente il tuo accesso.',
        searchLabel: 'Trova un utente',
        searchPlaceholder: 'Nome utente, nome visualizzato o ID esatto…',
        search: 'Cerca',
        refresh: 'Aggiorna',
        noUsers: 'Nessun utente trovato',
        results_one: '{{count}} utente',
        results_other: '{{count}} utenti',
        editUser: 'Modifica {{username}}',
        displayName: 'Nome visualizzato',
        flagsTitle: 'Permessi / flag',
        flags: {
            ADMIN: 'Amministratore',
        },
        flagValue: 'Flag: {{value}}',
        member: 'Utente',
        selfDemoteWarning:
            'Rimuovere il flag di amministratore revocherà immediatamente l’accesso a questa pagina.',
        confirmDelete: 'Eliminare {{username}}?',
        deleteWarning:
            'L’account, le attività e le sessioni saranno eliminati subito e definitivamente. L’azione non può essere annullata. Eliminando il tuo account verrai disconnesso.',
        updated: 'Utente aggiornato.',
        deleted: 'Utente eliminato definitivamente.',
        pagination: 'Pagine degli utenti',
        previous: 'Precedente',
        next: 'Successiva',
        page: 'Pagina {{page}} di {{total}}',
        confirmDeletion: 'Conferma eliminazione',
    },
} satisfies typeof en;
