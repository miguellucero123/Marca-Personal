// Función para mostrar el mensaje de bienvenida de manera más segura
function mostrarMensajeBienvenida() {
    const mensaje = "Miguel Lucero | Meteorología de Montaña y Calidad del Aire";
    alert(mensaje);
}

// Función para manejar el desplazamiento suave
function inicializarScrollSuave() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            const targetElement = document.querySelector(targetId);
            
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

// Función para manejar efectos de animación en la navegación
function inicializarEfectosNav() {
    const nav = document.querySelector('nav');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 100) {
            nav.classList.add('nav-scrolled');
        } else {
            nav.classList.remove('nav-scrolled');
        }
    });
}

// Inicialización cuando el DOM está cargado
document.addEventListener('DOMContentLoaded', () => {
    inicializarScrollSuave();
    inicializarEfectosNav();
});