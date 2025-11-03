// Panel de Administración METGO_3D
import { meteorologicalDB } from './db-connection.js';

// Configuración de alertas
let alertConfig = {
    maxTemp: 30,
    minTemp: 10,
    maxPM25: 50
};

// Sistema de alertas
class AlertSystem {
    constructor() {
        this.subscribers = new Set();
        this.alertHistory = [];
    }

    subscribe(callback) {
        this.subscribers.add(callback);
    }

    unsubscribe(callback) {
        this.subscribers.delete(callback);
    }

    async checkConditions(data) {
        if (data.temperature > alertConfig.maxTemp) {
            this.createAlert('high', `Temperatura alta en ${data.location}: ${data.temperature}°C`);
        }
        if (data.temperature < alertConfig.minTemp) {
            this.createAlert('high', `Temperatura baja en ${data.location}: ${data.temperature}°C`);
        }
        if (data.pm25 && data.pm25 > alertConfig.maxPM25) {
            this.createAlert('high', `Nivel crítico de PM2.5 en ${data.location}: ${data.pm25} μg/m³`);
        }
    }

    createAlert(level, message) {
        const alert = {
            level,
            message,
            timestamp: new Date().toISOString()
        };
        this.alertHistory.unshift(alert);
        this.notifySubscribers(alert);
        
        // Guardar en la base de datos
        meteorologicalDB.saveAlert(alert);
    }

    notifySubscribers(alert) {
        this.subscribers.forEach(callback => callback(alert));
    }

    getHistory() {
        return this.alertHistory;
    }
}

// Instancia del sistema de alertas
const alertSystem = new AlertSystem();

// Manejadores de eventos del formulario
document.getElementById('alertConfigForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    alertConfig = {
        maxTemp: parseFloat(document.getElementById('maxTemp').value),
        minTemp: parseFloat(document.getElementById('minTemp').value),
        maxPM25: parseFloat(document.getElementById('maxPM25').value)
    };
    await meteorologicalDB.saveAlertConfig(alertConfig);
    alert('Configuración guardada exitosamente');
});

// Exportación de datos
document.getElementById('exportForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const station = document.getElementById('stationSelect').value;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const format = document.getElementById('formatSelect').value;

    try {
        const data = await meteorologicalDB.getDataRange(station, startDate, endDate);
        exportData(data, format);
    } catch (error) {
        console.error('Error al exportar datos:', error);
        alert('Error al exportar datos. Por favor, intente nuevamente.');
    }
});

// Función para exportar datos
function exportData(data, format) {
    switch (format) {
        case 'csv':
            exportCSV(data);
            break;
        case 'json':
            exportJSON(data);
            break;
        case 'xlsx':
            exportExcel(data);
            break;
    }
}

function exportCSV(data) {
    const csvContent = convertToCSV(data);
    downloadFile(csvContent, 'metgo3d-data.csv', 'text/csv');
}

function exportJSON(data) {
    const jsonContent = JSON.stringify(data, null, 2);
    downloadFile(jsonContent, 'metgo3d-data.json', 'application/json');
}

function exportExcel(data) {
    // Implementar exportación a Excel
    alert('Exportación a Excel en desarrollo');
}

function convertToCSV(data) {
    const header = ['Fecha', 'Ubicación', 'Temperatura', 'Humedad', 'PM2.5', 'PM10'];
    const rows = data.map(item => [
        item.timestamp,
        item.location,
        item.temperature,
        item.humidity || '',
        item.pm25 || '',
        item.pm10 || ''
    ]);
    return [header, ...rows].map(row => row.join(',')).join('\n');
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
}

// Manejo de estaciones
function calibrateStation(stationId) {
    // Implementar lógica de calibración
    alert(`Iniciando calibración de la estación ${stationId}`);
}

// Modal para nueva estación
document.getElementById('addStationBtn').addEventListener('click', () => {
    document.getElementById('modal').style.display = 'block';
});

function closeModal() {
    document.getElementById('modal').style.display = 'none';
}

document.getElementById('newStationForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const stationData = {
        name: document.getElementById('stationName').value,
        location: document.getElementById('stationLocation').value,
        sensors: Array.from(document.querySelectorAll('input[type="checkbox"]:checked'))
            .map(cb => cb.value)
    };
    
    try {
        await meteorologicalDB.addStation(stationData);
        alert('Estación agregada exitosamente');
        closeModal();
    } catch (error) {
        console.error('Error al agregar estación:', error);
        alert('Error al agregar la estación');
    }
});

// Inicialización
async function initializeAdmin() {
    try {
        // Cargar configuración de alertas
        const savedConfig = await meteorologicalDB.getAlertConfig();
        if (savedConfig) {
            alertConfig = savedConfig;
            document.getElementById('maxTemp').value = savedConfig.maxTemp;
            document.getElementById('minTemp').value = savedConfig.minTemp;
            document.getElementById('maxPM25').value = savedConfig.maxPM25;
        }

        // Cargar historial de alertas
        const alertHistory = await meteorologicalDB.getAlertHistory();
        updateAlertHistory(alertHistory);

        // Suscribirse a actualizaciones de datos
        meteorologicalDB.subscribeToUpdates('copiapo', data => alertSystem.checkConditions(data));
        meteorologicalDB.subscribeToUpdates('paipote', data => alertSystem.checkConditions(data));
    } catch (error) {
        console.error('Error al inicializar el panel de administración:', error);
    }
}

function updateAlertHistory(alerts) {
    const container = document.getElementById('alertHistory');
    container.innerHTML = alerts.map(alert => `
        <div class="alert-item ${alert.level}">
            <div class="alert-time">${new Date(alert.timestamp).toLocaleString()}</div>
            <div class="alert-message">${alert.message}</div>
        </div>
    `).join('');
}

// Iniciar el panel de administración
initializeAdmin();