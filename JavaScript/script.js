/* =========================================================
    1. MODELO DE DATOS (Encapsulamiento)
   ========================================================= */
class Equipo {
    constructor({ id, descripcion, marca, modelo, serie, fechaAlta, fechaBaja = null, fechaMantenimiento = null, estado = 'Activo' }) {
        this.id = id;
        this.descripcion = descripcion;
        this.marca = marca;
        this.modelo = modelo;
        this.serie = serie;
        this.fechaAlta = fechaAlta;
        this.fechaBaja = fechaBaja;
        this.fechaMantenimiento = fechaMantenimiento;
        this.estado = estado; // 'Activo' | 'Baja'
    }

    // Método de negocio: Determinar si está disponible
    estaDisponible() {
        return this.estado === 'Activo';
    }

    // Método de negocio: Procesar baja
    darDeBaja(fecha) {
        if (!this.estaDisponible()) throw new Error("El equipo ya está de baja.");
        this.estado = 'Baja';
        this.fechaBaja = fecha;
    }

    // Método de negocio: Registrar mantenimiento
    registrarMantenimiento(fecha) {
        if (!this.estaDisponible()) throw new Error("No se puede dar mantenimiento a un equipo de baja.");
        this.fechaMantenimiento = fecha;
    }

    // Helper para CSS
    obtenerClaseEstado() {
        if (this.estado === 'Baja') return 'badge-baja';
        if (this.fechaMantenimiento) return 'badge-mant';
        return 'badge-activo';
    }
}

/* =========================================================
    2. SERVICIO (Simulación de API y Lógica de Negocio)
   ========================================================= */
class InventarioService {
    constructor() {
        this.STORAGE_KEY = 'inventario_avanzado_db';
    }

    // Simular llamada asíncrona a un servidor (Fetch simulado)
    async obtenerTodos() {
        return new Promise((resolve) => {
            setTimeout(() => {
                const data = localStorage.getItem(this.STORAGE_KEY);
                let equipos = [];
                if (data) {
                    // Re-hidratar objetos JSON a instancias de la clase Equipo
                    equipos = JSON.parse(data).map(e => new Equipo(e));
                } else {
                    // Datos iniciales simulados (JSON)
                    equipos = [
                        new Equipo({id: '001', descripcion: 'Laptop Dev', marca: 'Dell', modelo: 'XPS', serie: '123X', fechaAlta: '2023-01-01'}),
                        new Equipo({id: '002', descripcion: 'Monitor 24', marca: 'LG', modelo: 'Ultra', serie: '999Y', fechaAlta: '2023-02-15'})
                    ];
                    this.guardarCambios(equipos);
                }
                resolve(equipos);
            }, 300); // Simular 300ms de latencia de red
        });
    }

    async guardarCambios(equipos) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(equipos));
    }

    async agregarEquipo(datos) {
        const equipos = await this.obtenerTodos();
        
        // Validación estricta de ID
        if (equipos.some(e => e.id === datos.id)) {
            throw new Error(`El ID ${datos.id} ya existe en la base de datos.`);
        }

        const nuevoEquipo = new Equipo(datos);
        equipos.push(nuevoEquipo);
        await this.guardarCambios(equipos);
        return nuevoEquipo;
    }

    async actualizarEstado(id, accion, fecha) {
        const equipos = await this.obtenerTodos();
        const equipo = equipos.find(e => e.id === id);

        if (!equipo) throw new Error("Equipo no encontrado");

        // Ejecutar lógica encapsulada en la clase
        if (accion === 'baja') {
            equipo.darDeBaja(fecha);
        } else if (accion === 'mantenimiento') {
            equipo.registrarMantenimiento(fecha);
        }

        await this.guardarCambios(equipos);
    }
}

/* =========================================================
    3. UI CONTROLLER (Manipulación del DOM)
   ========================================================= */
class Interfaz {
    constructor() {
        this.servicio = new InventarioService();
        this.tablaBody = document.getElementById('tabla-body');
        this.inputBusqueda = document.getElementById('busqueda');
    }

    // Inicializador dependiente de la página
    async init() {
        const path = window.location.pathname;

        if (path.includes('altas.html')) {
            this.configurarFormularioAlta();
        } else if (path.includes('consulta.html')) {
            this.configurarBusqueda();
            await this.cargarTabla('lectura');
        } else if (path.includes('bajas.html')) {
            await this.cargarTabla('baja');
        } else if (path.includes('mantenimiento.html')) {
            await this.cargarTabla('mantenimiento');
        }
    }

    // --- LÓGICA DE TABLAS ---
    async cargarTabla(modo, filtro = '') {
        if (!this.tablaBody) return;

        this.tablaBody.innerHTML = '<tr><td colspan="6" class="loading">Cargando datos remotos...</td></tr>';
        
        try {
            const equipos = await this.servicio.obtenerTodos();
            
            // Filtro de búsqueda
            const filtrados = equipos.filter(eq => 
                eq.descripcion.toLowerCase().includes(filtro.toLowerCase()) || 
                eq.id.includes(filtro) ||
                eq.marca.toLowerCase().includes(filtro.toLowerCase())
            );

            this.renderizarFilas(filtrados, modo);
        } catch (error) {
            this.mostrarAlerta('error', 'Error de conexión', error.message);
        }
    }

    renderizarFilas(equipos, modo) {
        this.tablaBody.innerHTML = ''; // Limpiar

        if (equipos.length === 0) {
            this.tablaBody.innerHTML = '<tr><td colspan="6" style="text-align:center">No se encontraron registros</td></tr>';
            return;
        }

        // Uso de DocumentFragment para optimizar el DOM (solo 1 reflow)
        const fragmento = document.createDocumentFragment();

        equipos.forEach(eq => {
            const tr = document.createElement('tr');
            
            // Construcción segura del HTML
            let botonAccion = '';
            if (eq.estaDisponible()) {
                if (modo === 'baja') {
                    botonAccion = `<button class="btn btn-sm btn-danger" onclick="app.confirmarAccion('${eq.id}', 'baja')">Dar Baja</button>`;
                } else if (modo === 'mantenimiento') {
                    botonAccion = `<button class="btn btn-sm btn-warning" onclick="app.confirmarAccion('${eq.id}', 'mantenimiento')">Mant.</button>`;
                }
            }

            const estadoLabel = `<span class="badge ${eq.obtenerClaseEstado()}">${eq.estado}</span>`;
            const infoExtra = eq.fechaMantenimiento ? `<br><small class="text-muted">Mant: ${eq.fechaMantenimiento}</small>` : '';

            tr.innerHTML = `
                <td><strong>${eq.id}</strong></td>
                <td>${eq.descripcion}</td>
                <td>${eq.marca} - ${eq.modelo}</td>
                <td>${eq.serie}</td>
                <td>${estadoLabel}${infoExtra}</td>
                <td>${modo === 'lectura' ? eq.fechaAlta : botonAccion}</td>
            `;
            fragmento.appendChild(tr);
        });

        this.tablaBody.appendChild(fragmento);
    }

    configurarBusqueda() {
        if (this.inputBusqueda) {
            this.inputBusqueda.addEventListener('input', (e) => {
                this.cargarTabla('lectura', e.target.value);
            });
        }
    }

    // --- LÓGICA DE ALTAS ---
    configurarFormularioAlta() {
        const form = document.getElementById('form-altas');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            // Recolección de datos
            const formData = {
                id: document.getElementById('id').value.trim(),
                descripcion: document.getElementById('descripcion').value.trim(),
                marca: document.getElementById('marca').value.trim(),
                modelo: document.getElementById('modelo').value.trim(),
                serie: document.getElementById('serie').value.trim(),
                fechaAlta: document.getElementById('fecha').value
            };

            // Validaciones básicas de UI
            if (Object.values(formData).some(val => val === '')) {
                this.mostrarAlerta('warning', 'Campos incompletos', 'Por favor llene todos los campos.');
                return;
            }

            try {
                await this.servicio.agregarEquipo(formData);
                this.mostrarAlerta('success', 'Guardado', 'Equipo registrado correctamente');
                form.reset();
            } catch (error) {
                this.mostrarAlerta('error', 'Error', error.message);
            }
        });
    }

    // --- INTERACCIÓN CON SWEETALERT2 ---
    confirmarAccion(id, tipo) {
        const titulos = {
            'baja': '¿Confirmar Baja?',
            'mantenimiento': 'Registrar Mantenimiento'
        };

        Swal.fire({
            title: titulos[tipo],
            html: `Ingrese la fecha para proceder:<br><input type="date" id="swal-date" class="swal2-input" value="${new Date().toISOString().split('T')[0]}">`,
            icon: tipo === 'baja' ? 'warning' : 'info',
            showCancelButton: true,
            confirmButtonText: 'Guardar',
            cancelButtonText: 'Cancelar',
            preConfirm: () => {
                const fecha = document.getElementById('swal-date').value;
                if (!fecha) Swal.showValidationMessage('La fecha es obligatoria');
                return fecha;
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await this.servicio.actualizarEstado(id, tipo, result.value);
                    this.mostrarAlerta('success', 'Actualizado', `El equipo ${id} ha sido actualizado.`);
                    
                    // Recargar tabla manteniendo contexto
                    const modo = tipo === 'baja' ? 'baja' : 'mantenimiento';
                    this.cargarTabla(modo);
                } catch (error) {
                    this.mostrarAlerta('error', 'Error', error.message);
                }
            }
        });
    }

    mostrarAlerta(icono, titulo, texto) {
        Swal.fire({ icon: icono, title: titulo, text: texto, timer: 3000, showConfirmButton: false });
    }
}

// Inicialización Global
const app = new Interfaz();
document.addEventListener('DOMContentLoaded', () => app.init());