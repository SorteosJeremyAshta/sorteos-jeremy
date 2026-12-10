/**
 * SORTEOS JEREMY ASHTA — Registro central de números
 * ---------------------------------------------------
 * Pega este código en Extensiones > Apps Script de tu Google Sheet.
 * 1) Ejecuta una vez la función configurarHoja (acepta los permisos).
 * 2) Implementar > Nueva implementación > Aplicación web
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier persona
 * 3) Copia la URL que termina en /exec y pégala en app.js (CONFIG.apiUrl).
 *
 * Estados en la columna "Estado":
 *   RESERVADO -> la persona envió su comprobante (número BLOQUEADO)
 *   VENDIDO   -> tú verificaste el Yape (número BLOQUEADO)
 *   ANULADO   -> el pago era falso o se canceló (el número se LIBERA)
 * Los números nunca se liberan solos: solo si tú pones ANULADO.
 */

const CANTIDAD_NUMEROS = 275;
const PRECIO = 5;
const NOMBRE_HOJA = "Ventas";
const NOMBRE_CARPETA = "Comprobantes Sorteo Jeremy Ashta";
const ENCABEZADOS = ["Fecha", "Código", "Nombre", "Celular", "Números", "Total (S/)", "Comprobante", "Estado"];
const COL_NUMEROS = 5;
const COL_ESTADO = 8;

// ---------- Configuración inicial (ejecutar una sola vez) ----------
function configurarHoja() {
  const hoja = obtenerHoja_();
  hoja.getRange(1, 1, 1, ENCABEZADOS.length)
    .setValues([ENCABEZADOS])
    .setFontWeight("bold")
    .setBackground("#0b3d1a")
    .setFontColor("#ffffff");
  hoja.setFrozenRows(1);
  hoja.getRange(2, COL_NUMEROS, hoja.getMaxRows() - 1, 1).setNumberFormat("@");

  const reglaEstado = SpreadsheetApp.newDataValidation()
    .requireValueInList(["RESERVADO", "VENDIDO", "ANULADO"], true)
    .build();
  hoja.getRange(2, COL_ESTADO, hoja.getMaxRows() - 1, 1).setDataValidation(reglaEstado);

  obtenerCarpeta_();
  SpreadsheetApp.getActive().toast("Hoja lista. Ahora implementa como aplicación web.");
}

// ---------- GET: estado de todos los números ----------
function doGet() {
  const estado = leerEstado_();
  return responder_({ ok: true, vendidos: estado.vendidos, reservados: estado.reservados });
}

// ---------- POST: registrar una compra y bloquear sus números ----------
function doPost(e) {
  let datos;
  try {
    datos = JSON.parse(e.postData.contents);
  } catch (err) {
    return responder_({ ok: false, error: "Solicitud inválida." });
  }

  const nombre = String(datos.nombre || "").trim().slice(0, 120);
  const celular = String(datos.celular || "").trim();
  const numeros = normalizarNumeros_(datos.numeros);

  if (!nombre) return responder_({ ok: false, error: "Falta el nombre." });
  if (!/^\d{9}$/.test(celular)) return responder_({ ok: false, error: "Celular inválido." });
  if (!numeros) return responder_({ ok: false, error: "Números inválidos." });

  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(20000);
  } catch (err) {
    return responder_({ ok: false, error: "Hay muchas compras al mismo tiempo. Intenta de nuevo en unos segundos." });
  }

  try {
    // Se revisa DENTRO del candado: dos personas no pueden tomar el mismo número.
    const estado = leerEstado_();
    const tomados = new Set(estado.vendidos.concat(estado.reservados));
    const ocupados = numeros.filter(n => tomados.has(n));

    if (ocupados.length > 0) {
      return responder_({
        ok: false,
        ocupados: ocupados,
        vendidos: estado.vendidos,
        reservados: estado.reservados,
        error: "Algunos números ya fueron comprados."
      });
    }

    const codigo = "SA-" + Utilities.formatDate(new Date(), "America/Lima", "yyMMdd-HHmmss") +
      "-" + Math.floor(Math.random() * 900 + 100);

    let enlace = "";
    if (datos.comprobante && datos.comprobante.base64) {
      const bytes = Utilities.base64Decode(datos.comprobante.base64);
      const tipo = datos.comprobante.tipo || "image/jpeg";
      const archivo = obtenerCarpeta_().createFile(
        Utilities.newBlob(bytes, tipo, codigo + " - " + nombre + ".jpg")
      );
      enlace = archivo.getUrl();
    }

    const fila = [
      new Date(),
      codigo,
      textoSeguro_(nombre),
      "'" + celular,
      numeros.join(", "),
      calcularTotal_(numeros.length),
      enlace,
      "RESERVADO"
    ];

    const hoja = obtenerHoja_();
    const destino = hoja.getRange(hoja.getLastRow() + 1, 1, 1, fila.length);
    destino.offset(0, COL_NUMEROS - 1, 1, 1).setNumberFormat("@");
    destino.setValues([fila]);
    SpreadsheetApp.flush();

    return responder_({ ok: true, codigo: codigo, numeros: numeros, total: calcularTotal_(numeros.length) });
  } finally {
    candado.releaseLock();
  }
}

// ---------- Utilidades ----------
function leerEstado_() {
  const hoja = obtenerHoja_();
  const ultima = hoja.getLastRow();
  const vendidos = [];
  const reservados = [];
  if (ultima < 2) return { vendidos, reservados };

  const filas = hoja.getRange(2, 1, ultima - 1, ENCABEZADOS.length).getValues();
  filas.forEach(fila => {
    const estado = String(fila[COL_ESTADO - 1] || "RESERVADO").trim().toUpperCase();
    if (estado === "ANULADO") return;
    const lista = estado === "VENDIDO" ? vendidos : reservados;
    (String(fila[COL_NUMEROS - 1]).match(/\d+/g) || []).forEach(n => lista.push(String(Number(n))));
  });

  const unicos = a => Array.from(new Set(a)).sort((x, y) => Number(x) - Number(y));
  const listaVendidos = unicos(vendidos);
  const setVendidos = new Set(listaVendidos);
  return { vendidos: listaVendidos, reservados: unicos(reservados).filter(n => !setVendidos.has(n)) };
}

function normalizarNumeros_(lista) {
  if (!Array.isArray(lista) || lista.length === 0 || lista.length > CANTIDAD_NUMEROS) return null;
  const salida = [];
  for (const valor of lista) {
    const n = Number(valor);
    if (!Number.isInteger(n) || n < 1 || n > CANTIDAD_NUMEROS) return null;
    salida.push(String(n));
  }
  const unicos = Array.from(new Set(salida));
  return unicos.sort((a, b) => Number(a) - Number(b));
}

function calcularTotal_(cantidad) {
  return Math.floor(cantidad / 3) * 10 + (cantidad % 3) * PRECIO;
}

function textoSeguro_(texto) {
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function obtenerHoja_() {
  const libro = SpreadsheetApp.getActive();
  return libro.getSheetByName(NOMBRE_HOJA) || libro.insertSheet(NOMBRE_HOJA);
}

function obtenerCarpeta_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("CARPETA_ID");
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (err) { /* se creará otra */ }
  }
  const carpeta = DriveApp.createFolder(NOMBRE_CARPETA);
  props.setProperty("CARPETA_ID", carpeta.getId());
  return carpeta;
}

function responder_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}
