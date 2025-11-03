// Configuración y manejo de la base de datos en la nube para METGO_3D
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-app.js';
import { getDatabase, ref, set, onValue, get } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-database.js';

// Configuración de Firebase (reemplazar con tus credenciales)
const firebaseConfig = {
    apiKey: "TU_API_KEY",
    authDomain: "metgo3d.firebaseapp.com",
    databaseURL: "https://metgo3d-default-rtdb.firebaseio.com",
    projectId: "metgo3d",
    storageBucket: "metgo3d.appspot.com",
    messagingSenderId: "TU_MESSAGING_ID",
    appId: "TU_APP_ID"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// Clase para manejar los datos meteorológicos
class MeteorologicalData {
    constructor() {
        this.dbRef = ref(database, 'meteorological_data');
        this.alertConfigRef = ref(database, 'alert_config');
        this.alertHistoryRef = ref(database, 'alert_history');
        this.stationsRef = ref(database, 'stations');
    }

    // Guardar nuevos datos
    async saveData(location, data) {
        try {
            const timestamp = new Date().toISOString();
            await set(ref(database, `meteorological_data/${location}/${timestamp}`), {
                temperature: data.temperature,
                humidity: data.humidity || null,
                pm25: data.pm25 || null,
                pm10: data.pm10 || null,
                timestamp: timestamp,
                location: location
            });
            console.log(`Datos guardados para ${location}`);
            return true;
        } catch (error) {
            console.error('Error al guardar datos:', error);
            return false;
        }
    }

    // Guardar configuración de alertas
    async saveAlertConfig(config) {
        try {
            await set(this.alertConfigRef, config);
            return true;
        } catch (error) {
            console.error('Error al guardar configuración de alertas:', error);
            return false;
        }
    }

    // Obtener configuración de alertas
    async getAlertConfig() {
        try {
            const snapshot = await get(this.alertConfigRef);
            return snapshot.val();
        } catch (error) {
            console.error('Error al obtener configuración de alertas:', error);
            return null;
        }
    }

    // Guardar alerta en el historial
    async saveAlert(alert) {
        try {
            const timestamp = new Date().toISOString();
            await set(ref(database, `alert_history/${timestamp}`), alert);
            return true;
        } catch (error) {
            console.error('Error al guardar alerta:', error);
            return false;
        }
    }

    // Obtener datos en tiempo real
    subscribeToUpdates(location, callback) {
        const locationRef = ref(database, `meteorological_data/${location}`);
        // En cada cambio, enviamos sólo el último registro (más útil para la UI)
        onValue(locationRef, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                const timestamps = Object.keys(data).sort();
                const latest = data[timestamps[timestamps.length - 1]];
                callback(latest);
            }
        });
    }

    // Obtener último registro
    async getLatestData(location) {
        try {
            const locationRef = ref(database, `meteorological_data/${location}`);
            const snapshot = await get(locationRef);
            const data = snapshot.val();
            if (!data) return null;
            const timestamps = Object.keys(data).sort();
            return data[timestamps[timestamps.length - 1]];
        } catch (error) {
            console.error('Error al obtener último registro:', error);
            return null;
        }
    }

    // Obtener datos en un rango de fechas
    async getDataRange(station, startDate, endDate) {
        try {
            const path = station === 'all' ? 'meteorological_data' : `meteorological_data/${station}`;
            const dataRef = ref(database, path);
            const snapshot = await get(dataRef);
            const data = snapshot.val();
            if (!data) return [];
            const start = new Date(startDate);
            const end = new Date(endDate);
            const entries = Object.entries(data).flatMap(([key, value]) => {
                // if station === 'all', data is nested by station
                if (station === 'all') {
                    return Object.entries(value || {}).map(([ts, v]) => v);
                }
                return [[key, value]];
            });
            // Normalize entries to values with timestamps
            const values = entries.map(([k, v]) => v);
            const filtered = values.filter(item => {
                const d = new Date(item.timestamp || item.created || 0);
                return d >= start && d <= end;
            });
            return filtered;
        } catch (error) {
            console.error('Error al obtener rango de datos:', error);
            return [];
        }
    }

    // Obtener historial de alertas
    async getAlertHistory() {
        try {
            const snapshot = await get(this.alertHistoryRef);
            const data = snapshot.val();
            return data ? Object.values(data).sort((a, b) => 
                new Date(b.timestamp) - new Date(a.timestamp)
            ) : [];
        } catch (error) {
            console.error('Error al obtener historial de alertas:', error);
            return [];
        }
    }

    // Agregar nueva estación
    async addStation(stationData) {
        try {
            const newStationRef = ref(database, `stations/${stationData.name.toLowerCase()}`);
            await set(newStationRef, {
                ...stationData,
                created: new Date().toISOString(),
                status: 'active'
            });
            return true;
        } catch (error) {
            console.error('Error al agregar estación:', error);
            return false;
        }
    }

    // Obtener lista de estaciones
    async getStations() {
        try {
            const snapshot = await get(this.stationsRef);
            return snapshot.val() || {};
        } catch (error) {
            console.error('Error al obtener estaciones:', error);
            return {};
        }
    }
}

// Exportar la clase para su uso
export const meteorologicalDB = new MeteorologicalData();