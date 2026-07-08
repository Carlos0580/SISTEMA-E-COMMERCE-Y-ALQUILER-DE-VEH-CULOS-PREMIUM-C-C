const app = (() => {
    // Estado de la Aplicación
    let currentData = { vehiculos: [], motos: [] };
    let currentTab = 'vehiculos';
    let cart = [];
    let currentRentalItem = null;

    // Inicialización asíncrona
    const init = async () => {
        try {
            const response = await fetch('vehiculo.json');
            if (!response.ok) throw new Error("Error al cargar el catálogo de vehículos.");
            currentData = await response.json();
            
            setupEventListeners();
            renderCatalog();
        } catch (error) {
            Swal.fire('Error', 'No se pudo conectar a la base de datos de Luxury Motors.', 'error');
            console.error(error);
        }
    };

    const setupEventListeners = () => {
        // Pestañas
        document.querySelectorAll('#catalogTabs button').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('#catalogTabs button').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                currentTab = e.target.dataset.type;
                renderCatalog(document.getElementById('searchInput').value);
            });
        });

        // Buscador
        document.getElementById('searchInput').addEventListener('input', (e) => {
            renderCatalog(e.target.value);
        });

        // Modal de Alquiler dinámico
        document.getElementById('rentalTypeSelect').addEventListener('change', updateRentalSubtotal);
        document.getElementById('rentalQuantity').addEventListener('input', updateRentalSubtotal);
        document.getElementById('confirmRentalBtn').addEventListener('click', confirmRental);
    };

    const formatCurrency = (num) => {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
    };

    // Renderizador Dinámico de Tarjetas
    const renderCatalog = (searchTerm = "") => {
        const container = document.getElementById('catalogContainer');
        container.innerHTML = "";
        
        let items = currentData[currentTab] || [];
        
        if (searchTerm) {
            items = items.filter(item => 
                item.marca.toLowerCase().includes(searchTerm.toLowerCase()) || 
                item.modelo.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        if(items.length === 0) {
            container.innerHTML = `<div class="col-12 text-center text-muted mt-5"><h4>No se encontraron resultados.</h4></div>`;
            return;
        }

        items.forEach(item => {
            const badgeHtml = item.oferta_alquiler ? `<span class="offer-badge">${item.oferta_alquiler}</span>` : '';
            
            const card = document.createElement('div');
            card.className = "col-12 col-md-6 col-lg-4";
            card.innerHTML = `
                <div class="premium-card h-100 d-flex flex-column">
                    ${badgeHtml}
                    <div class="position-relative">
                        <img src="${item.logo}" class="brand-logo-small" alt="${item.marca}" onerror="this.style.display='none'">
                        <div class="card-img-wrapper">
                            <img src="${item.imagen}" class="card-img-top" alt="${item.modelo}" onerror="this.src='https://via.placeholder.com/400x200/ffffff/000000?text=Imagen+No+Disponible'">
                        </div>
                    </div>
                    <div class="card-body d-flex flex-column">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <small class="text-info border border-info px-2 py-1 rounded">Cod: ${item.codigo}</small>
                            <small class="text-muted"><i class="fa-solid fa-gas-pump me-1"></i>${item.combustible}</small>
                        </div>
                        <h5 class="card-title fw-bold text-white mb-0">${item.marca} ${item.modelo}</h5>
                        <p class="text-muted small">${item.tipo} | ${item.categoria}</p>
                        
                        <ul class="price-list mt-auto">
                            <li><span>Venta:</span> <span class="price-val">${formatCurrency(item.precio_venta)}</span></li>
                            <li><span>Alquiler (Día):</span> <span class="price-val">${formatCurrency(item.precio_alquiler_dia)}</span></li>
                            <li><span>Alquiler (Hora):</span> <span class="price-val">${formatCurrency(item.precio_alquiler_hora)}</span></li>
                        </ul>
                        
                        <div class="d-flex gap-2 mt-3">
                            <button class="btn btn-outline-info w-50 fw-bold" onclick="app.openRentalModal(${item.codigo})">Alquilar</button>
                            <button class="btn btn-info text-white w-50 fw-bold" onclick="app.directBuy(${item.codigo})">Comprar</button>
                        </div>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
    };

    // Lógica del Carrito y Modales
    const findItemByCode = (codigo) => {
        let item = currentData.vehiculos.find(v => v.codigo === codigo);
        if (!item) item = currentData.motos.find(m => m.codigo === codigo);
        return item;
    };

    const directBuy = (codigo) => {
        const item = findItemByCode(codigo);
        cart.push({
            id: Date.now(),
            item: item,
            type: 'Venta',
            detail: 'N/A',
            subtotal: item.precio_venta
        });
        updateCartUI();
        Swal.fire({ toast: true, position: 'bottom-end', icon: 'success', title: `${item.modelo} agregado al carrito (Venta)`, showConfirmButton: false, timer: 2000 });
    };

    const openRentalModal = (codigo) => {
        currentRentalItem = findItemByCode(codigo);
        document.getElementById('rentalModelName').innerText = `${currentRentalItem.marca} ${currentRentalItem.modelo}`;
        document.getElementById('rentalQuantity').value = 1;
        document.getElementById('rentalTypeSelect').value = 'dia';
        updateRentalSubtotal();
        
        const modal = new bootstrap.Modal(document.getElementById('rentalModal'));
        modal.show();
    };

    const updateRentalSubtotal = () => {
        if (!currentRentalItem) return;
        const type = document.getElementById('rentalTypeSelect').value;
        const qty = parseInt(document.getElementById('rentalQuantity').value) || 1;
        const price = type === 'dia' ? currentRentalItem.precio_alquiler_dia : currentRentalItem.precio_alquiler_hora;
        document.getElementById('rentalSubtotal').innerText = formatCurrency(price * qty);
    };

    const confirmRental = () => {
        const type = document.getElementById('rentalTypeSelect').value;
        const qty = parseInt(document.getElementById('rentalQuantity').value) || 1;
        const price = type === 'dia' ? currentRentalItem.precio_alquiler_dia : currentRentalItem.precio_alquiler_hora;
        
        cart.push({
            id: Date.now(),
            item: currentRentalItem,
            type: 'Alquiler',
            detail: `${qty} ${type === 'dia' ? 'Días' : 'Horas'}`,
            subtotal: price * qty
        });
        
        updateCartUI();
        bootstrap.Modal.getInstance(document.getElementById('rentalModal')).hide();
        Swal.fire({ toast: true, position: 'bottom-end', icon: 'success', title: `Alquiler agregado al carrito`, showConfirmButton: false, timer: 2000 });
    };

    const updateCartUI = () => {
        document.getElementById('cartBadge').innerText = cart.length;
        const tbody = document.getElementById('cartTableBody');
        tbody.innerHTML = "";
        
        let total = 0;
        cart.forEach(cartItem => {
            total += cartItem.subtotal;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>
                    <div class="d-flex align-items-center">
                        <img src="${cartItem.item.imagen}" width="50" class="me-2 rounded bg-white p-1" style="object-fit: contain;">
                        <span class="fw-bold">${cartItem.item.marca} ${cartItem.item.modelo}</span>
                    </div>
                </td>
                <td><span class="badge ${cartItem.type === 'Venta' ? 'bg-success' : 'bg-primary'}">${cartItem.type}</span></td>
                <td>${cartItem.detail}</td>
                <td class="text-end fw-bold">${formatCurrency(cartItem.subtotal)}</td>
                <td><button class="btn btn-sm btn-danger" onclick="app.removeFromCart(${cartItem.id})"><i class="fa-solid fa-trash"></i></button></td>
            `;
            tbody.appendChild(tr);
        });
        document.getElementById('cartTotal').innerText = formatCurrency(total);
    };

    const removeFromCart = (id) => {
        cart = cart.filter(c => c.id !== id);
        updateCartUI();
    };

    const clearCart = () => {
        cart = [];
        updateCartUI();
    };

    // EL TRUCO INFALIBLE: Generación de PDF vía String Literal
    const generateContract = () => {
        if (cart.length === 0) {
            Swal.fire('Atención', 'El carrito está vacío.', 'warning');
            return;
        }

        // 1. Analizar composición del carrito
        const hasVentas = cart.some(c => c.type === 'Venta');
        const hasAlquileres = cart.some(c => c.type === 'Alquiler');
        
        let documentTitle = "";
        let legalClause = "";

        if (hasVentas && !hasAlquileres) {
            documentTitle = "FACTURA DE VENTA";
        } else if (!hasVentas && hasAlquileres) {
            documentTitle = "CONTRATO DE ALQUILER Y ACUERDO DE RESPONSABILIDAD";
            legalClause = `
                <div style="margin-top: 30px; font-size: 12px; color: #555; text-align: justify; border-top: 1px solid #ddd; padding-top: 20px;">
                    <strong>CLÁUSULA DE RESPONSABILIDAD:</strong> El arrendatario asume plena responsabilidad civil y penal por los daños ocasionados al vehículo y a terceros durante el período de alquiler. El vehículo debe ser devuelto en las mismas condiciones estéticas y mecánicas. 
                    <br><br>
                    <div style="display: flex; justify-content: space-between; margin-top: 50px;">
                        <div style="text-align: center; width: 45%; border-top: 1px solid #000; padding-top: 5px;">Firma del Arrendatario</div>
                        <div style="text-align: center; width: 45%; border-top: 1px solid #000; padding-top: 5px;">Representante Luxury Motors</div>
                    </div>
                </div>
            `;
        } else {
            documentTitle = "FACTURA DE VENTA Y CONTRATO DE ALQUILER";
            legalClause = `
                <div style="margin-top: 30px; font-size: 12px; color: #555; text-align: justify; border-top: 1px solid #ddd; padding-top: 20px;">
                    <strong>CLÁUSULA DE RESPONSABILIDAD (APLICA A VEHÍCULOS RENTADOS):</strong> El arrendatario asume total responsabilidad sobre las unidades en calidad de alquiler. Los vehículos adquiridos (ventas) quedan exentos de esta cláusula a partir de su entrega.
                    <br><br>
                    <div style="display: flex; justify-content: space-between; margin-top: 50px;">
                        <div style="text-align: center; width: 45%; border-top: 1px solid #000; padding-top: 5px;">Firma del Cliente</div>
                        <div style="text-align: center; width: 45%; border-top: 1px solid #000; padding-top: 5px;">Autorización Luxury Motors</div>
                    </div>
                </div>
            `;
        }

        // 2. Construcción de Filas del Carrito para el String HTML
        let totalFactura = 0;
        let rowsHtml = cart.map(c => {
            totalFactura += c.subtotal;
            // Manejamos imágenes en base64 nativo o rutas relativas limpias (html2pdf intercepta bien las URLs locales en el mismo dominio)
            return `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding: 10px; text-align: center;">
                        <img src="${c.item.imagen}" style="width: 80px; max-height: 50px; object-fit: contain;">
                    </td>
                    <td style="padding: 10px;"><strong>${c.item.marca}</strong> ${c.item.modelo} <br><span style="font-size:10px; color:#888;">Cod: ${c.item.codigo}</span></td>
                    <td style="padding: 10px; text-align: center;">${c.type}</td>
                    <td style="padding: 10px; text-align: center;">${c.detail}</td>
                    <td style="padding: 10px; text-align: right; font-weight: bold;">${formatCurrency(c.subtotal)}</td>
                </tr>
            `;
        }).join('');

        // 3. Ensamblaje del String Literal Definitivo
        let fechaActual = new Date().toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });
        
        const htmlStringDefinitivo = `
            <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333;">
                
                <div style="text-align: center; margin-bottom: 30px;">
                    <img src="assets/logo_pagina.png" style="max-width: 200px; margin-bottom: 15px;" onerror="this.style.display='none'">
                    <h2 style="margin: 0; color: #1a1a1a; letter-spacing: 1px;">LUXURY MOTORS ELITE CORP.</h2>
                    <h4 style="margin: 5px 0 0 0; color: #555; text-transform: uppercase;">${documentTitle}</h4>
                    <p style="margin: 5px 0 0 0; font-size: 12px; color: #777;">Fecha de emisión: ${fechaActual}</p>
                </div>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
                    <thead>
                        <tr style="background-color: #f8f9fa; border-bottom: 2px solid #333;">
                            <th style="padding: 12px 10px; text-align: center;">FOTO</th>
                            <th style="padding: 12px 10px; text-align: left;">Vehículo / Modelo</th>
                            <th style="padding: 12px 10px; text-align: center;">Operación</th>
                            <th style="padding: 12px 10px; text-align: center;">Detalle</th>
                            <th style="padding: 12px 10px; text-align: right;">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="4" style="text-align: right; padding: 15px 10px; font-size: 18px; font-weight: bold;">TOTAL:</td>
                            <td style="text-align: right; padding: 15px 10px; font-size: 18px; font-weight: bold; color: #000;">
                                ${formatCurrency(totalFactura)}
                            </td>
                        </tr>
                    </tfoot>
                </table>
                ${legalClause}
                <div style="text-align: center; font-size: 10px; color: #aaa; margin-top: 30px;">
                    Documento generado por Sistema E-Commerce Premium V5.1
                </div>
            </div>
        `;

        // 4. Cerrar Modales y Limpiar Backdrops (Evitar Cuelgues)
        const modalInstance = bootstrap.Modal.getInstance(document.getElementById('cartModal'));
        if(modalInstance) modalInstance.hide();
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';

        // 5. Configurar opciones y disparar html2pdf
        const opt = {
            margin:       0.5,
            filename:     `Factura_LuxuryMotors_${Date.now()}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true },
            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        // Mostrar un loader
        Swal.fire({
            title: 'Generando Documento...',
            text: 'Procesando PDF con calidad Premium.',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        html2pdf().set(opt).from(htmlStringDefinitivo).save().then(() => {
            clearCart();
            Swal.fire('¡Éxito!', 'Documento PDF generado correctamente.', 'success');
        }).catch(err => {
            Swal.fire('Error', 'Hubo un problema al generar el PDF.', 'error');
            console.error("PDF Generation Error:", err);
        });
    };

    // Auto-Inicializar
    document.addEventListener("DOMContentLoaded", init);

    // API Pública
    return {
        openRentalModal,
        directBuy,
        removeFromCart,
        clearCart,
        generateContract
    };
})();