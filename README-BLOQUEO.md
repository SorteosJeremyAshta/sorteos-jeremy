# Sorteos Jeremy Ashta — Bloqueo de números y pago con Yape

## Qué hace ahora
- Cuando una persona envía su participación, sus números se **bloquean para todos** (se ven en amarillo "Reservado") y ya no se pueden volver a elegir.
- Si dos personas intentan el mismo número al mismo tiempo, solo la primera lo consigue; a la segunda se le avisa y se le quita de su selección.
- La cuadrícula se actualiza sola cada 30 segundos.
- Al tocar **COMPRAR MIS NUMERITOS** se abre directo la ventana con el **QR de Yape**, los números y el monto exacto. Botón "Guardar QR" para pagar desde el mismo celular.
- La foto del comprobante se guarda en tu Google Drive y queda enlazada en la hoja.

## Instalación (una sola vez, ~10 minutos)
1. Crea una hoja nueva en Google Sheets (ej. "Ventas Sorteo Jeremy Ashta").
2. Menú **Extensiones > Apps Script**. Borra lo que haya y pega todo `apps-script/Codigo.gs`. Guarda.
3. Arriba elige la función **configurarHoja** y pulsa **Ejecutar**. Acepta los permisos (Google avisará "app no verificada": Configuración avanzada > Ir al proyecto).
4. **Implementar > Nueva implementación** > tipo **Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
5. Copia la URL que termina en `/exec`.
6. En `app.js`, línea `apiUrl: ""`, pega la URL entre las comillas. Sube la página como siempre.

> Si cambias el código de Apps Script, usa **Implementar > Administrar implementaciones > Editar > Nueva versión** para que la URL siga siendo la misma.

## Cómo administrar los números (en la hoja "Ventas")
Columna **Estado**:
| Estado | Qué significa | Número |
|---|---|---|
| RESERVADO | Envió comprobante, falta que revises el Yape | Bloqueado (amarillo) |
| VENDIDO | Verificaste el pago | Bloqueado (rojo) |
| ANULADO | Pago falso o cancelado | **Se libera** |

Los números **nunca se liberan solos**. Solo vuelven a estar disponibles si tú pones ANULADO.
