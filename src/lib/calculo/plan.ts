// Plan de corte que muestran las pestañas Materiales y Optimización: barras por color de
// aluminio y láminas por tipo de vidrio, la misma agrupación que cobra el costeo.
// Puro: descuentos y parámetros de lámina se inyectan; sin storage ni estado.
import {
    agruparPorColorAluminio,
    fusionarLaminasPorTipo,
    fusionarPerfilesPorColor,
} from "./grupos"
import { calcularAccesorios, optimizarCortes } from "./motor-8025"
import { calcularPlanPuertas, type PlanPuertas } from "./plan-puertas"
import { calcularMetricasVidrio, optimizarLaminasVidrio, type MetricasVidrio } from "./vidrio"
import { agruparVidrios } from "./vidrios-por-tipo"
import { ParametrosPuertaAluminaSchema } from "@/lib/schemas"
import {
    TAMANOS_LAMINA,
    type Accesorios,
    type ConfiguracionPrecios,
    type DescuentosPorSistema,
    type LaminaVidrio,
    type OptimizacionPerfil,
    type ParametrosPuertaAlumina,
    type Puerta,
    type Ventana,
    type VidrioCorte,
} from "@/lib/types"

export interface EntradaPlanCorte {
    ventanas: readonly Ventana[]
    descuentos: DescuentosPorSistema
    precios: Pick<ConfiguracionPrecios, "tamanoLamina" | "kerfVidrio" | "minRestoVidrio">
    puertas?: readonly Puerta[]
    parametrosPuerta?: ParametrosPuertaAlumina
}

export interface PlanCorte {
    optimizacion: Record<string, OptimizacionPerfil>
    accesorios: Accesorios | null
    vidrios: VidrioCorte[]
    laminasVidrio: LaminaVidrio[]
    metricasVidrio: MetricasVidrio
    // El optimizador lanza si una pieza no cabe en ninguna orientación de la lámina
    // configurada (F3.3): se devuelve el mensaje para no tumbar la pestaña de Optimización.
    errorLaminas: string | null
    puertas: PlanPuertas
}

const PARAMETROS_PUERTA_POR_DEFECTO = ParametrosPuertaAluminaSchema.parse({})

export function calcularPlanCorte({
    ventanas,
    descuentos,
    precios,
    puertas = [],
    parametrosPuerta = PARAMETROS_PUERTA_POR_DEFECTO,
}: EntradaPlanCorte): PlanCorte {
    const planPuertas = calcularPlanPuertas(puertas, parametrosPuerta)
    if (ventanas.length === 0 && puertas.length === 0) {
        return {
            optimizacion: {},
            accesorios: null,
            vidrios: [],
            laminasVidrio: [],
            metricasVidrio: calcularMetricasVidrio([]),
            errorLaminas: null,
            puertas: planPuertas,
        }
    }

    const optimizacion = fusionarPerfilesPorColor(
        agruparPorColorAluminio(ventanas).map(({ color, ventanas: grupo }) => ({
            color,
            optimizacion: optimizarCortes(grupo, descuentos),
        })),
        puertas.map((puerta) => puerta.colorAluminio)
    )
    const accesorios = ventanas.length > 0 ? calcularAccesorios(ventanas, descuentos) : null
    const grupos = agruparVidrios(ventanas, descuentos, planPuertas)
    const vidrios = grupos.flatMap((grupo) => grupo.vidrios)

    const { ancho: laminaAncho, alto: laminaAlto } = TAMANOS_LAMINA[precios.tamanoLamina]
    const opciones = { laminaAncho, laminaAlto, kerf: precios.kerfVidrio, minResto: precios.minRestoVidrio }
    try {
        const laminasVidrio = fusionarLaminasPorTipo(
            grupos.map(({ etiqueta, vidrios: grupo }) => ({
                etiqueta,
                laminas: optimizarLaminasVidrio(grupo, opciones),
            }))
        )
        return {
            optimizacion,
            accesorios,
            vidrios,
            laminasVidrio,
            metricasVidrio: calcularMetricasVidrio(laminasVidrio),
            errorLaminas: null,
            puertas: planPuertas,
        }
    } catch (error) {
        return {
            optimizacion,
            accesorios,
            vidrios,
            laminasVidrio: [],
            metricasVidrio: calcularMetricasVidrio([]),
            errorLaminas: error instanceof Error ? error.message : String(error),
            puertas: planPuertas,
        }
    }
}
