
const CONFIG = {
  precio: 5,
  cantidadNumeros: 275,
  fechaSorteo: "Por definir",
  whatsapp: "51956069098",

  // URL de tu Apps Script (termina en /exec). Ver README-BLOQUEO.md
  apiUrl: "",

  // Cada cuántos segundos se vuelve a consultar qué números ya se compraron
  refrescarCada: 30
};

// ==========================================
// ESTADO DE LOS NÚMEROS
// Se llenan desde Google Sheets (Apps Script)
// ==========================================

let seleccionados = [];

let numerosVendidos = [];
let numerosReservados = [];

let reservaEnProceso = false;

function numeroOcupado(numero) {
  return numerosVendidos.includes(numero) || numerosReservados.includes(numero);
}

// ==========================================
// CONSULTAR NÚMEROS COMPRADOS
// ==========================================

async function cargarEstado() {
  if (!CONFIG.apiUrl) {
    console.warn("CONFIG.apiUrl está vacío: los números no se bloquean entre visitantes.");
    return;
  }

  try {
    const respuesta = await fetch(CONFIG.apiUrl + "?t=" + Date.now());
    const datos = await respuesta.json();

    if (datos.ok) {
      aplicarEstado(datos.vendidos, datos.reservados);
    }
  } catch (error) {
    console.error("No se pudo consultar el estado de los números:", error);
  }
}

function aplicarEstado(vendidos, reservados) {
  numerosVendidos = (vendidos || []).map(String);
  numerosReservados = (reservados || []).map(String);

  // Si alguien compró un número que yo tenía marcado, se quita de mi selección
  const perdidos = seleccionados.filter(numeroOcupado);

  if (perdidos.length > 0) {
    seleccionados = seleccionados.filter(n => !numeroOcupado(n));
  }

  generarNumeros();
  return perdidos;
}

// ==========================================
// CAMBIAR DE PANTALLA
// ==========================================

function irAlSorteo() {
  const portada = document.getElementById("portada");
  const sorteo = document.getElementById("sorteo");

  if (!portada || !sorteo) {
    console.error("No se encontró la portada o la sección del sorteo.");
    return;
  }

  portada.style.setProperty("display", "none", "important");
  sorteo.style.setProperty("display", "block", "important");
  sorteo.classList.add("mostrar");

  generarNumeros();
  actualizarResumen();
  cargarEstado();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// MENÚ
// ==========================================

function toggleMenu() {
  document.getElementById("menu").classList.toggle("activo");
}

function cerrarMenu() {
  document.getElementById("menu").classList.remove("activo");
}

// ==========================================
// GENERAR LOS 275 NÚMEROS
// ==========================================

function generarNumeros() {
  const cuadricula = document.getElementById("cuadricula");

  if (!cuadricula) return;

  cuadricula.innerHTML = "";

  for (let i = 1; i <= CONFIG.cantidadNumeros; i++) {
    const numero = String(i);
    const boton = document.createElement("button");

    boton.type = "button";
    boton.textContent = numero;
    boton.classList.add("numero");

    if (numerosVendidos.includes(numero)) {
      boton.classList.add("vendido");
      boton.disabled = true;
      boton.title = "Número vendido";

    } else if (numerosReservados.includes(numero)) {
      boton.classList.add("reservado");
      boton.disabled = true;
      boton.title = "Número reservado";

    } else {
      boton.classList.add("disponible");

      if (seleccionados.includes(numero)) {
        boton.classList.add("seleccionado");
      }

      boton.addEventListener("click", () => {
        seleccionarNumero(numero);
      });
    }

    cuadricula.appendChild(boton);
  }

  actualizarResumen();
}

// ==========================================
// SELECCIONAR NÚMEROS
// ==========================================

function seleccionarNumero(numero) {
  if (numeroOcupado(numero)) {
    return;
  }

  if (seleccionados.includes(numero)) {
    seleccionados = seleccionados.filter(n => n !== numero);
  } else {
    seleccionados.push(numero);
  }

  seleccionados.sort((a, b) => Number(a) - Number(b));

  generarNumeros();
}

// ==========================================
// CALCULAR PRECIO
// PROMOCIÓN: 3 NÚMEROS POR S/10
// ==========================================

function calcularTotal(cantidad) {
  const grupos = Math.floor(cantidad / 3);
  const restantes = cantidad % 3;

  return (grupos * 10) + (restantes * CONFIG.precio);
}

// ==========================================
// ACTUALIZAR RESUMEN
// ==========================================

function actualizarResumen() {
  const textoNumeros = document.getElementById("numerosSeleccionados");
  const textoTotal = document.getElementById("total");

  if (!textoNumeros || !textoTotal) return;

  textoNumeros.textContent =
    seleccionados.length === 0
      ? "Ninguno"
      : seleccionados.join(", ");

  const total = calcularTotal(seleccionados.length);

  textoTotal.textContent = "S/. " + total.toFixed(2);

  actualizarBarraPago(total);

  const montoYape = document.getElementById("montoYape");

  if (montoYape) {
    montoYape.textContent = "S/ " + total.toFixed(2);
  }
}

// ==========================================
// BARRA FIJA CON EL TOTAL (SIEMPRE VISIBLE)
// ==========================================

function actualizarBarraPago(total) {
  const barra = document.getElementById("barraPago");

  if (!barra) return;

  const cantidad = seleccionados.length;
  const visible = cantidad > 0;

  barra.classList.toggle("visible", visible);
  document.body.classList.toggle("con-barra-pago", visible);

  if (!visible) return;

  document.getElementById("barraCantidad").textContent =
    cantidad === 1 ? "1 número elegido" : cantidad + " números elegidos";

  document.getElementById("barraTotal").textContent = "S/ " + total.toFixed(2);

  const ahorro = cantidad * CONFIG.precio - total;
  const faltan = 3 - (cantidad % 3);

  document.getElementById("barraPromo").textContent =
    ahorro > 0
      ? "🔥 Ahorras S/ " + ahorro.toFixed(2)
      : (faltan < 3 ? "🔥 +" + faltan + " y pagas 3 x S/ 10" : "");
}

// ==========================================
// COMPRAR: ABRIR DIRECTO EL QR DE YAPE
// ==========================================

function abrirFormulario() {
  if (seleccionados.length === 0) {
    alert("Primero selecciona tus numeritos.");
    return;
  }

  abrirPagoYape();
}

function abrirPagoYape() {
  const modal = document.getElementById("modalYape");

  if (!modal) return;

  document.getElementById("modalNumeros").textContent = seleccionados.join(", ");
  document.getElementById("modalMonto").textContent =
    "S/ " + calcularTotal(seleccionados.length).toFixed(2);

  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-abierto");

  // Revisar si alguien compró esos números mientras tanto
  cargarEstado().then(() => {
    if (seleccionados.length === 0) {
      cerrarPagoYape();
      alert("Los números que elegiste acaban de ser comprados. Elige otros, por favor.");
      return;
    }

    document.getElementById("modalNumeros").textContent = seleccionados.join(", ");
    document.getElementById("modalMonto").textContent =
      "S/ " + calcularTotal(seleccionados.length).toFixed(2);
  });
}

function cerrarPagoYape() {
  const modal = document.getElementById("modalYape");

  if (!modal) return;

  modal.classList.remove("abierto");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-abierto");
}

function yaPague() {
  cerrarPagoYape();

  const formulario = document.getElementById("participar");

  if (formulario) {
    formulario.scrollIntoView({ behavior: "smooth" });
  }

  setTimeout(() => {
    const nombre = document.getElementById("nombre");
    if (nombre && !nombre.value) nombre.focus({ preventScroll: true });
  }, 600);
}

// ==========================================
// REDUCIR LA FOTO DEL COMPROBANTE
// ==========================================

function comprimirImagen(archivo, ladoMaximo = 1280, calidad = 0.8) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();

    lector.onerror = () => reject(new Error("No se pudo leer el comprobante."));

    lector.onload = () => {
      const imagen = new Image();

      imagen.onerror = () => reject(new Error("El comprobante debe ser una imagen."));

      imagen.onload = () => {
        const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
        const lienzo = document.createElement("canvas");

        lienzo.width = Math.round(imagen.width * escala);
        lienzo.height = Math.round(imagen.height * escala);
        lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

        resolve(lienzo.toDataURL("image/jpeg", calidad).split(",")[1]);
      };

      imagen.src = lector.result;
    };

    lector.readAsDataURL(archivo);
  });
}

// ==========================================
// BLOQUEAR LOS NÚMEROS EN GOOGLE SHEETS
// ==========================================

async function reservarNumeros(nombre, celular, archivo) {
  if (seleccionados.length === 0) {
    throw new Error("No has seleccionado números.");
  }

  if (!CONFIG.apiUrl) {
    // Sin servidor configurado: se comporta como antes (sin bloqueo real)
    return "SA-" + Date.now();
  }

  const base64 = await comprimirImagen(archivo);

  let datos;

  try {
    const respuesta = await fetch(CONFIG.apiUrl, {
      method: "POST",
      // text/plain evita el bloqueo CORS de Apps Script
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        nombre: nombre,
        celular: celular,
        numeros: seleccionados,
        comprobante: { tipo: "image/jpeg", base64: base64 }
      })
    });

    datos = await respuesta.json();
  } catch (error) {
    throw new Error("No hay conexión con el sorteo. Revisa tu internet e inténtalo otra vez.");
  }

  if (datos.ocupados && datos.ocupados.length > 0) {
    aplicarEstado(datos.vendidos, datos.reservados);

    const error = new Error(
      "Lo sentimos, estos números ya fueron comprados por otra persona:\n\n" +
      datos.ocupados.join(", ") +
      "\n\nLos quitamos de tu selección. Elige otros y vuelve a enviar."
    );
    error.ocupados = true;
    throw error;
  }

  if (!datos.ok) {
    throw new Error(datos.error || "No se pudo registrar tu compra.");
  }

  return datos.codigo;
}

// ==========================================
// ENVIAR PARTICIPACIÓN POR WHATSAPP
// ==========================================

async function enviarWhatsApp() {
  if (reservaEnProceso) return;

  const nombre = document.getElementById("nombre").value.trim();
  const celular = document.getElementById("celular").value.trim();
  const comprobante = document.getElementById("comprobante");

  if (!nombre) {
    alert("Ingresa tu nombre completo.");
    return;
  }

  if (!/^\d{9}$/.test(celular)) {
    alert("Ingresa un número de celular válido de 9 dígitos.");
    return;
  }

  if (!comprobante.files || comprobante.files.length === 0) {
    alert("Debes seleccionar tu comprobante de Yape.");
    return;
  }

  if (seleccionados.length === 0) {
    alert("Primero selecciona tus numeritos.");
    return;
  }

  const total = calcularTotal(seleccionados.length);
  const numerosTexto = [...seleccionados].join(", ");

  const confirmar = confirm(
    "Confirma tu participación:\n\n" +
    "Nombre: " + nombre + "\n" +
    "Celular: " + celular + "\n" +
    "Números: " + numerosTexto + "\n" +
    "Total: S/. " + total.toFixed(2) + "\n\n" +
    "¿Deseas continuar a WhatsApp?"
  );

  if (!confirmar) return;

  reservaEnProceso = true;

  const boton = document.querySelector(".boton-enviar");
  const textoOriginal = boton ? boton.textContent : "ENVIAR";

  if (boton) {
    boton.disabled = true;
    boton.textContent = "BLOQUEANDO NÚMEROS...";
  }

  try {
    const reservaId = await reservarNumeros(nombre, celular, comprobante.files[0]);

    // Los números quedan bloqueados en esta pantalla también
    numerosReservados = numerosReservados.concat(seleccionados);

    const mensaje =
      "🌿 *SORTEOS JEREMY ASHTA* 🌿\n\n" +
      "¡Hola! Quiero confirmar mi participación.\n\n" +
      "👤 *Nombre:* " + nombre + "\n" +
      "📱 *Celular:* " + celular + "\n" +
      "🎟️ *Números:* " + numerosTexto + "\n" +
      "💰 *Total a pagar:* S/. " + total.toFixed(2) + "\n" +
      "🧾 *Código de solicitud:* " + reservaId + "\n\n" +
      "Adjunto mi comprobante de Yape para confirmar mi pago.\n\n" +
      "¡Muchas gracias! 🍀";

    const url =
      "https://wa.me/" +
      CONFIG.whatsapp +
      "?text=" +
      encodeURIComponent(mensaje);

    alert(
      "¡Listo! Tus números " + numerosTexto + " quedaron bloqueados a tu nombre.\n\n" +
      "Código: " + reservaId + "\n\n" +
      "Ahora continuarás a WhatsApp para enviar tu comprobante."
    );

    seleccionados = [];
    generarNumeros();

    window.location.href = url;

  } catch (error) {
    console.error("Error al reservar:", error);

    alert(
      error.message ||
      "Ocurrió un error al procesar tu solicitud."
    );

    if (error.ocupados) {
      const numeros = document.getElementById("numeros");
      if (numeros) numeros.scrollIntoView({ behavior: "smooth" });
    }

  } finally {
    reservaEnProceso = false;

    if (boton) {
      boton.disabled = false;
      boton.textContent = textoOriginal;
    }
  }
}

// ==========================================
// CONFIGURACIÓN INICIAL
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
  const fecha = document.getElementById("fechaSorteo");

  if (fecha) {
    fecha.textContent = CONFIG.fechaSorteo;
  }

  const contacto = document.getElementById("whatsappContacto");

  if (contacto) {
    contacto.href = "https://wa.me/" + CONFIG.whatsapp;
  }

  generarNumeros();
  cargarEstado();

  const modal = document.getElementById("modalYape");

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) cerrarPagoYape();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cerrarPagoYape();
  });

  // Mantener la cuadrícula al día mientras la página está abierta
  setInterval(() => {
    if (!document.hidden && !reservaEnProceso) cargarEstado();
  }, CONFIG.refrescarCada * 1000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) cargarEstado();
  });
});
