// Archivo de scripts principal para m2l1.html

import { meteorologicalDB } from './db-connection.js';

// Lógica del dashboard y gráficos
document.addEventListener('DOMContentLoaded', async () => {
    console.log('METGO_3D: iniciando UI y gráficos');

    // Configuración de Chart.js común
    const chartOptions = (title) => ({
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: title,
                data: [],
                borderColor: '#2e7d32',
                backgroundColor: 'rgba(46,125,50,0.08)',
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            plugins: { title: { display: true, text: title } },
            scales: {
                y: { title: { display: true, text: '°C' } },
                x: { title: { display: true, text: 'Hora' } }
            }
        }
    });

    // Crear instancias de gráficos vacíos
    const ctxCopiapo = document.getElementById('graficoCopiapo').getContext('2d');
    const chartCopiapo = new Chart(ctxCopiapo, chartOptions('Temperatura - Copiapó'));

    const ctxCompar = document.getElementById('graficoComparativo').getContext('2d');
    const chartCompar = new Chart(ctxCompar, {
        type: 'line',
        data: { labels: [], datasets: [
            { label: 'Copiapó', data: [], borderColor: '#2e7d32', tension: 0.3 },
            { label: 'Paipote', data: [], borderColor: '#ef6c00', tension: 0.3 }
        ]},
        options: { responsive: true, plugins: { title: { display: true, text: 'Comparativa: Copiapó vs Paipote' } } }
    });

    const ctxPM = document.getElementById('graficoCalidadAire').getContext('2d');
    const chartPM = new Chart(ctxPM, {
        type: 'line',
        data: { labels: [], datasets: [ { label: 'PM2.5 (μg/m³)', data: [], borderColor: '#6a1b9a', tension: 0.3 } ] },
        options: { responsive: true, plugins: { title: { display: true, text: 'PM2.5' } } }
    });

    // Mantener un buffer de etiquetas/valores
    const pushPoint = (chart, label, value, datasetIndex = 0, maxPoints = 24) => {
        const data = chart.data;
        if (!data.labels) data.labels = [];
        data.labels.push(label);
        data.datasets[datasetIndex].data.push(value);
        if (data.labels.length > maxPoints) {
            data.labels.shift();
            data.datasets.forEach(ds => ds.data.shift());
        }
        chart.update();
    };

    // Obtener configuración de alertas
    let alertConfig = { maxTemp: 40, minTemp: -10, maxPM25: 50 };
    try {
        const conf = await meteorologicalDB.getAlertConfig();
        if (conf) alertConfig = conf;
    } catch (err) { console.warn('No hay config de alertas, usando por defecto'); }

    // Función para procesar nueva lectura
    const handleReading = async (reading) => {
        if (!reading) return;
        const timeLabel = new Date(reading.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        // Actualizar dashboard
        const station = reading.location && reading.location.toLowerCase().includes('paipote') ? 'paipote' : 'copiapo';
        const cardId = station === 'paipote' ? 'paipoteCard' : 'copiapoCard';
        const card = document.getElementById(cardId);
        if (card) {
            card.querySelector('.temp-value').textContent = reading.temperature ?? '--';
            card.querySelector('.humidity').textContent = (reading.humidity != null) ? reading.humidity + '%' : '--%';
            card.querySelector('.pm25').textContent = (reading.pm25 != null) ? reading.pm25 + ' μg/m³' : '-- μg/m³';
            card.querySelector('.update-time').textContent = timeLabel;
        }

        // Añadir puntos a gráficos
        if (reading.location && reading.location.toLowerCase().includes('copiapo')) {
            pushPoint(chartCopiapo, timeLabel, reading.temperature);
        }
        // Comparativo: mantener series para ambas estaciones
        if (reading.location && reading.location.toLowerCase().includes('copiapo')) {
            pushPoint(chartCompar, timeLabel, reading.temperature, 0);
        } else {
            pushPoint(chartCompar, timeLabel, reading.temperature, 1);
        }

        // PM chart
        if (reading.pm25 != null) pushPoint(chartPM, timeLabel, reading.pm25);

        // Generar alertas si se exceden umbrales
        if (reading.temperature != null && (reading.temperature > alertConfig.maxTemp || reading.temperature < alertConfig.minTemp)) {
            createAlert('Temperatura fuera de rango en ' + reading.location + ': ' + reading.temperature + '°C');
        }
        if (reading.pm25 != null && reading.pm25 > alertConfig.maxPM25) {
            createAlert('PM2.5 crítica en ' + reading.location + ': ' + reading.pm25 + ' μg/m³');
        }
    };

    // Crear alerta en UI y persistir
    const createAlert = async (message) => {
        const alertObj = { message, timestamp: new Date().toISOString(), level: 'high' };
        // Insertar en UI
        const container = document.getElementById('alertasList');
        const el = document.createElement('div');
        el.className = 'alert-item high';
        el.innerHTML = `<div class="alert-time">${new Date(alertObj.timestamp).toLocaleString()}</div><div class="alert-message">${alertObj.message}</div>`;
        container.prepend(el);
        // Mostrar modal breve
        const modal = document.getElementById('alertModal');
        document.getElementById('alertMessage').textContent = alertObj.message;
        modal.style.display = 'block';
        setTimeout(() => modal.style.display = 'none', 6000);
        // Guardar en BD (si está disponible)
        try { await meteorologicalDB.saveAlert(alertObj); } catch (err) { console.warn('No fue posible guardar alerta en BD', err); }
    };

    // Cerrar modal
    document.querySelectorAll('.close-button').forEach(btn => btn.addEventListener('click', () => {
        document.getElementById('alertModal').style.display = 'none';
    }));

    // Suscribirse a actualizaciones de estaciones
    try {
        meteorologicalDB.subscribeToUpdates('copiapo', (latest) => handleReading(latest));
        meteorologicalDB.subscribeToUpdates('paipote', (latest) => handleReading(latest));
    } catch (err) { console.error('Error suscribiendo a actualizaciones:', err); }

    // Si no hay DB disponible (modo local), poblar con simulación inicial
    const simulateInitial = () => {
        const now = new Date();
        const sampleCop = { location: 'Copiapó', temperature: 24 + Math.random() * 6, humidity: 20 + Math.random() * 30, pm25: 10 + Math.random() * 40, timestamp: now.toISOString() };
        const sampleP = { location: 'Paipote', temperature: 23 + Math.random() * 6, humidity: 15 + Math.random() * 35, pm25: 12 + Math.random() * 50, timestamp: now.toISOString() };
        handleReading(sampleCop);
        handleReading(sampleP);
    };

    // Run initial simulation to populate charts if empty
    simulateInitial();

});

