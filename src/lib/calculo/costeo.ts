// Modelo de costeo D8, único en toda la app — reemplaza las dos calcularCostos que
// existían antes de F3 (una sin llamadores, otra local a useCotizador.ts).
//
//   1  Materiales           = despiece × precios de lista
//      (se cobran menos el descuento de proveedor solo si la obra lo traslada al cliente)
//   2  Mano de obra directa = m² × tarifa
//   3  Transporte           = input por proyecto
//   +  Costos adicionales   = ad-hoc de esta cotización (fijo o % sobre materiales cobrados)
//   A  COSTO DIRECTO        = 1 + 2 + 3 + costos adicionales
//   4  Overhead absorbido   = overhead mensual del taller × duración de la obra (meses)
//   B  COSTO DE PRODUCCIÓN  = A + 4
//   5  Imprevistos          = % sobre B
//   C  COSTO TOTAL          = B + 5
//   6  Utilidad             = % sobre C
//   D  PRECIO DE VENTA      = C + 6
//
// Puro: sin storage, sin estado — todo (precios, overhead, descuentos, duración,
// transporte) se inyecta. El overhead siempre asume 1 obra a la vez (ver memoria del
// proyecto): no hay forma de predecir obras simultáneas, y una es el supuesto
// conservador.
import { agruparPorColorAluminio } from "./grupos"
import { obtenerMotor, type EntradaCalculo, type MotorReferencia, type SalidaCalculo } from "./registro"
import { ORDEN_PERFILES } from "./motor-8025"
import { calcularAreaTotalM2 } from "./comun"
import { ACCESORIOS_PUERTA } from "./motor-puerta-alumina"
import { calcularPlanPuertas, type PlanPuertas } from "./plan-puertas"
import { optimizarLaminasVidrio } from "./vidrio"
import { agruparVidrios } from "./vidrios-por-tipo"
import type {
    ClaveVidrio,
    ParametrosPuertaAlumina,
    Puerta,
    Ventana,
    ConfiguracionPrecios,
    ConfiguracionOverhead,
    DescuentosPorSistema,
    CostosCalculadosCotizador,
    DescuentoProveedorObra,
} from "@/lib/types"
import { TAMANOS_LAMINA } from "@/lib/types"

export interface EntradaCosteo {
    ventanas: readonly Ventana[]
    puertas: readonly Puerta[]
    parametrosPuerta: ParametrosPuertaAlumina
    descuentos: DescuentosPorSistema
    precios: ConfiguracionPrecios
    overhead: ConfiguracionOverhead
    transporteProyecto: number
    duracionMesesProyecto: number
    descuentoProveedor: DescuentoProveedorObra
}

// Una puerta que no se puede fabricar: sin su despiece el total saldría incompleto.
class ErrorPuertas extends Error {}

type PrecioNumericKey = {
    [K in keyof ConfiguracionPrecios]: ConfiguracionPrecios[K] extends number ? K : never
}[keyof ConfiguracionPrecios]

const PRECIO_POR_PERFIL: Record<(typeof ORDEN_PERFILES)[number], PrecioNumericKey> = {
    Cabezal: "precioCabezal",
    Sillar: "precioSillar",
    "Jamba Izquierda": "precioJamba",
    "Jamba Derecha": "precioJamba",
    Enganche: "precioEnganche",
    Traslape: "precioTraslape",
    "Horizontal Superior": "precioHorizontalSuperior",
    "Horizontal Inferior": "precioHorizontalInferior",
}

// Each group is calculated on its own; with a single group the full output is reused as-is.
function salidaPorGrupo<G extends { ventanas: Ventana[] }>(
    motor: MotorReferencia,
    entradaMotor: EntradaCalculo,
    salidaCompleta: SalidaCalculo,
    grupos: G[]
): Array<[G, SalidaCalculo]> {
    return grupos.map((grupo) => [
        grupo,
        grupos.length === 1 ? salidaCompleta : motor.calcular({ ...entradaMotor, ventanas: grupo.ventanas }),
    ])
}

const costoBarras = (salida: SalidaCalculo, precios: ConfiguracionPrecios): number =>
    Object.entries(salida.optimizacionPerfiles).reduce((total, [clave, optimizacion]) => {
        const tipo = clave.split(" - ").at(-1) as (typeof ORDEN_PERFILES)[number] | undefined
        const precioKey = tipo ? PRECIO_POR_PERFIL[tipo] : undefined
        if (!precioKey) return total
        return total + optimizacion.barras.length * precios[precioKey]
    }, 0)

// Profiles of different colors cannot share a 6 m bar, so each aluminum color is optimized on its
// own bars, and its bars are priced with that color's surcharge over the base profile price.
function calcularCostoPerfiles(
    motor: MotorReferencia,
    entradaMotor: EntradaCalculo,
    salidaCompleta: SalidaCalculo,
    precios: ConfiguracionPrecios
): number {
    const grupos = agruparPorColorAluminio(entradaMotor.ventanas)
    return salidaPorGrupo(motor, entradaMotor, salidaCompleta, grupos).reduce((total, [{ color }, salida]) => {
        const recargo = precios.recargosColorAluminio?.[color] ?? 0
        return total + costoBarras(salida, precios) * (1 + recargo / 100)
    }, 0)
}

// Barras de las puertas por color y referencia, con el mismo recargo por color que las ventanas.
const calcularCostoPerfilesPuertas = ({ barras }: PlanPuertas, precios: ConfiguracionPrecios): number =>
    barras.reduce((total, { color, referencia, resultado }) => {
        const recargo = precios.recargosColorAluminio?.[color] ?? 0
        return total + resultado.barras.length * (precios.preciosPerfilPuerta?.[referencia] ?? 0) * (1 + recargo / 100)
    }, 0)

const calcularCostoAccesoriosPuertas = ({ accesorios }: PlanPuertas, precios: ConfiguracionPrecios): number =>
    accesorios
        ? ACCESORIOS_PUERTA.reduce((total, clave) => total + accesorios[clave] * (precios.preciosAccesorioPuerta?.[clave] ?? 0), 0)
        : 0

// Precio propio del tipo si lo tiene; si no (o la ventana no tiene tipo), el precio general.
export function precioPorTipo<T extends string>(
    precios: Partial<Record<T, number>>,
    tipo: T | undefined,
    precioGeneral: number
): number {
    return (tipo !== undefined ? precios[tipo] : undefined) ?? precioGeneral
}

export function precioLaminaVidrio(precios: ConfiguracionPrecios, clave: ClaveVidrio): number {
    const precio = precios.preciosVidrio?.[clave]
    return precio && precio > 0 ? precio : precios.precioVidrioLamina || 0
}

const areaVidriosM2 = (salida: SalidaCalculo): number => salida.vidrios.reduce((total, v) => total + (v.area || 0), 0)

// Glass of different color or thickness cannot come out of the same sheet, so each glass type
// is packed on its own sheets (doors and windows together) and priced with its own sheet price.
// Sandblasting is charged per m² of finished glass and does not change how sheets are packed.
function calcularCostoVidrio(
    motor: MotorReferencia,
    entradaMotor: EntradaCalculo,
    planPuertas: PlanPuertas,
    precios: ConfiguracionPrecios
): number {
    const { ventanas, descuentos, ...opcionesLamina } = entradaMotor
    const costoLaminas = agruparVidrios(ventanas, descuentos, planPuertas).reduce(
        (total, { clave, vidrios }) =>
            total + optimizarLaminasVidrio(vidrios, opcionesLamina).length * precioLaminaVidrio(precios, clave),
        0
    )

    const ventanasSandblasting = ventanas.filter((ventana) => ventana.sandblasting)
    const areaVentanas =
        ventanasSandblasting.length > 0 ? areaVidriosM2(motor.calcular({ ...entradaMotor, ventanas: ventanasSandblasting })) : 0
    const areaPuertas = planPuertas.puertas.reduce(
        (total, { puerta, despiece }) => total + (puerta.sandblasting && despiece ? despiece.vidrio.area : 0),
        0
    )

    return costoLaminas + (areaVentanas + areaPuertas) * (precios.precioSandblasting || 0)
}

export function calcularCosteo(entrada: EntradaCosteo): CostosCalculadosCotizador {
    const { ventanas, puertas, parametrosPuerta, descuentos, precios, overhead, transporteProyecto, duracionMesesProyecto, descuentoProveedor } =
        entrada

    const planPuertas = calcularPlanPuertas(puertas, parametrosPuerta)
    if (planPuertas.errores.length > 0) throw new ErrorPuertas(planPuertas.errores.join(" "))

    // Solo 8025 está validado (D1); el registro ya lo garantiza en el formulario, pero
    // una ventana legada con otro sistema no debe tirar la cotización entera.
    const motor = obtenerMotor("8025")
    if (!motor) throw new Error("El motor de referencia 8025 no está registrado")

    // Única fuente del tamaño de lámina (F3.3): precios.tamanoLamina, no un parámetro suelto.
    const { ancho: laminaAncho, alto: laminaAlto } = TAMANOS_LAMINA[precios.tamanoLamina]
    const entradaMotor: EntradaCalculo = {
        ventanas,
        descuentos,
        laminaAncho,
        laminaAlto,
        kerf: precios.kerfVidrio,
        minResto: precios.minRestoVidrio,
    }
    const salida = motor.calcular(entradaMotor)

    // 1. Materiales — perfiles se compran por barra completa de 6 m, no por metro usado.
    // Las claves de optimizacionPerfiles llevan el sistema como prefijo ("8025 - Cabezal"),
    // igual que en lib/design/piezas.ts.
    const costoPerfiles = calcularCostoPerfiles(motor, entradaMotor, salida, precios) + calcularCostoPerfilesPuertas(planPuertas, precios)

    // Cerraduras y rodachinas al precio del tipo de cada ventana (sin tipo o sin precio propio:
    // el precio general).
    const costoCerradurasRodachinas = ventanas.reduce((total, ventana, i) => {
        const { cerraduras, rodachinas } = salida.accesoriosPorVentana[i]
        return (
            total +
            cerraduras * precioPorTipo(precios.preciosCerradura, ventana.cerradura, precios.precioCerradura) +
            rodachinas * precioPorTipo(precios.preciosRodachina, ventana.rodachina, precios.precioRodachina)
        )
    }, 0)

    const costoAccesorios =
        costoCerradurasRodachinas +
        calcularCostoAccesoriosPuertas(planPuertas, precios) +
        salida.accesorios.guiasSuperior * precios.precioGuia +
        salida.accesorios.guiasInferior * precios.precioGuia +
        salida.accesorios.tornillosHojas * precios.precioTornillo8mm +
        salida.accesorios.tornillosMarco * precios.precioTornillo8mm +
        salida.accesorios.tornillosInstalacion * precios.precioTornillo10mm

    // El vidrio se compra por lámina entera consumida, no por m² neto (una lámina
    // parcialmente usada igual se compró completa), con el precio de su color y calibre.
    const costoVidrio = calcularCostoVidrio(motor, entradaMotor, planPuertas, precios)

    // Solo ventanas: el vidrio de la puerta va con pisavidrio y su lista de accesorios no lleva empaque.
    const metrosEmpaque = salida.vidrios.reduce((total, v) => total + ((v.ancho * 2 + v.alto * 2) / 1000 || 0), 0)
    const costoEmpaque = metrosEmpaque * precios.precioEmpaque

    const costoMateriales = costoPerfiles + costoAccesorios + costoVidrio + costoEmpaque

    const descuentoProveedorPorcentaje = descuentoProveedor.porcentaje ?? precios.descuentoProveedor
    const ahorroProveedor = costoMateriales * (descuentoProveedorPorcentaje / 100)
    const descuentoAlCliente = descuentoProveedor.bajaPrecioCliente ? ahorroProveedor : 0
    const materialesCobrados = costoMateriales - descuentoAlCliente

    // 2. Mano de obra directa
    const areaTotal = salida.areaTotalM2 + calcularAreaTotalM2(puertas)
    const costoManoObra = areaTotal * precios.manoDeObra

    // 3. Transporte (input del proyecto, ya no un valor global de precios)
    const costoTransporte = transporteProyecto

    // Costos adicionales ad-hoc de esta cotización: % se calcula sobre materiales cobrados.
    let costosAdicionalesTotal = 0
    const costosAdicionalesDetalle = (precios.costosAdicionales || []).map((costo) => {
        const valorCalculado = costo.tipo === "porcentaje" ? materialesCobrados * (costo.valor / 100) : costo.valor
        costosAdicionalesTotal += valorCalculado
        return { ...costo, valorCalculado }
    })

    // A. Costo directo
    const costoDirecto = materialesCobrados + costoManoObra + costoTransporte + costosAdicionalesTotal

    // 4. Overhead absorbido por tiempo (siempre 1 obra a la vez)
    const overheadMensual =
        overhead.servicioLuz +
        overhead.servicioAgua +
        overhead.servicioInternet +
        overhead.servicioGas +
        overhead.arriendo +
        overhead.herramienta +
        overhead.admin
    const overheadAbsorbido = overheadMensual * duracionMesesProyecto

    // B. Costo de producción
    const costoProduccion = costoDirecto + overheadAbsorbido

    // 5. Imprevistos
    const imprevistosMonto = costoProduccion * (precios.imprevistos / 100)

    // C. Costo total
    const costoTotal = costoProduccion + imprevistosMonto

    // 6. Utilidad
    const utilidadMonto = costoTotal * (precios.utilidad / 100)

    // D. Precio de venta
    const total = costoTotal + utilidadMonto

    const precioPorM2 = areaTotal > 0 ? total / areaTotal : 0
    const valoresPorProducto = [...ventanas, ...puertas].map((v) => {
        const area = (v.ancho * v.alto) / 1_000_000
        return { id: v.id, area, valor: area * precioPorM2 }
    })

    return {
        costoPerfiles,
        costoAccesorios,
        costoVidrio,
        costoEmpaque,
        costoMateriales,
        costoManoObra,
        costoTransporte,
        costosAdicionalesDetalle,
        costosAdicionalesTotal,
        costoDirecto,
        overheadAbsorbido,
        costoProduccion,
        imprevistosMonto,
        costoTotal,
        utilidadMonto,
        total,
        descuentoProveedorPorcentaje,
        ahorroProveedor,
        descuentoAlCliente,
        gananciaTaller: utilidadMonto + ahorroProveedor - descuentoAlCliente,
        areaTotal,
        precioPorM2,
        valoresPorProducto,
    }
}

export interface ResultadoCosteo {
    costos: CostosCalculadosCotizador | null
    error: string | null
}

// Una pieza de vidrio que no cabe en la lámina configurada (F3.3) no debe tumbar el
// cotizador: se devuelve el mensaje en vez de un costo silenciosamente mal.
export function intentarCosteo(entrada: EntradaCosteo): ResultadoCosteo {
    try {
        return { costos: calcularCosteo(entrada), error: null }
    } catch (error) {
        const mensaje = error instanceof Error ? error.message : String(error)
        const solucion =
            error instanceof ErrorPuertas
                ? "Corrige las medidas de la puerta o los descuentos en Admin → Puerta Alumina."
                : "Cambia el tamaño de lámina para poder cotizar este vidrio."
        return { costos: null, error: `${mensaje} ${solucion}` }
    }
}
