export interface MaintenanceState {
    maintenance: { enabled: boolean; message: string };
    updatedAt: string | null;
}

export interface MaintenanceUpdate {
    maintenance: MaintenanceState['maintenance'];
}

export const defaultMaintenanceState: MaintenanceState = {
    maintenance: { enabled: false, message: '' },
    updatedAt: null
};
