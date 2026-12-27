import { format } from "date-fns"
import { es } from "date-fns/locale"

import { LONGITUD_BARRA } from "../calculo/comun"
import type { BarrasPuertaPorColor, PuertaCalculada } from "../calculo/plan-puertas"
import { calcularMetricasVidrio } from "../calculo/vidrio"
import { PERFILES_PUERTA_ALUMINA } from "../catalogo-alumina"
import { etiquetaPieza, obtenerTipoHoja } from "../design/piezas"
import { getColorAluminioLabel } from "../types"
import type {
    DocumentoPlanCorte,
    LaminaPlanCorte,
    LaminaVidrio,
    OptimizacionPerfil,
    PerfilPlanCorte,
    PiezaListaMaestra,
    PiezaPuertaPlanCorte,
    TotalesPlanCorte,
} from "../types"

export interface EntradaDocumentoPlanCorte {
    proyecto: string
    laminas: readonly LaminaVidrio[]
    perfiles: Readonly<Record<string, OptimizacionPerfil>>
    barrasPuertas?: readonly BarrasPuertaPorColor[]
    puertas?: readonly PuertaCalculada[]
    hoy: Date
}

// Con varios colores las claves llegan como "Negro · 8025 - Cabezal" (fusionarPerfilesPorColor).
const SEPARADOR_COLOR = " · "

function armarLamina(lamina: LaminaVidrio): LaminaPlanCorte {
    return {
        numero: lamina.numero,
        grupo: lamina.grupo ?? null,
        ancho: lamina.anchoLamina,
        alto: lamina.altoLamina,
        deInventario: lamina.restoId !== undefined,
        // El empaquetador ya trae ancho y alto girados cuando rotado es true.
        piezas: lamina.vidrios.map(({ vidrio, x, y, rotado }) => ({
            etiqueta: etiquetaPieza(vidrio),
            hoja: obtenerTipoHoja(vidrio),
            descripcion: `${vidrio.ventana} - ${vidrio.tipo}`,
            x,
            y,
            ancho: vidrio.ancho,
            alto: vidrio.alto,
            rotada: rotado,
        })),
        restos: lamina.restos.map(({ tipo, x, y, ancho, alto }) => ({ tipo, x, y, ancho, alto })),
        areaUsada: lamina.areaUsada,
        areaSobrante: lamina.areaSobrante,
    }
}

function armarPerfilesVentanas(perfiles: Readonly<Record<string, OptimizacionPerfil>>): PerfilPlanCorte[] {
    return Object.entries(perfiles).map(([clave, { barras, metrosUsados }]) => {
        const separador = clave.indexOf(SEPARADOR_COLOR)
        return {
            color: separador === -1 ? null : clave.slice(0, separador),
            perfil: separador === -1 ? clave : clave.slice(separador + SEPARADOR_COLOR.length),
            barras: barras.map((cortes) => ({
                cortes,
                sobrante: Math.max(0, LONGITUD_BARRA - cortes.reduce((total, corte) => total + corte, 0)),
            })),
            metrosUsados,
        }
    })
}

// Perfiles de ventanas y, después, de puertas. Las barras de puerta llegan en mm y con el corte de
// sierra ya descontado del sobrante; aquí van en metros como las demás.
export function armarPerfiles(
    perfiles: Readonly<Record<string, OptimizacionPerfil>>,
    barrasPuertas: readonly BarrasPuertaPorColor[],
): PerfilPlanCorte[] {
    const deVentanas = armarPerfilesVentanas(perfiles)
    const variosColores = new Set(barrasPuertas.map(({ color }) => color)).size > 1 || deVentanas.some(({ color }) => color !== null)
    const dePuertas = barrasPuertas.map(({ color, referencia, resultado }) => ({
        color: variosColores ? getColorAluminioLabel(color) : null,
        perfil: PERFILES_PUERTA_ALUMINA[referencia].nombre,
        barras: resultado.barras.map(({ piezas, sobrante }) => ({
            cortes: piezas.map((pieza) => pieza / 1000),
            sobrante: sobrante / 1000,
        })),
        metrosUsados: resultado.consumoNeto / 1000,
    }))
    return [...deVentanas, ...dePuertas]
}

// Qué pieza es cada corte de puerta y sus ángulos: la barra sola no lo dice.
const armarPiezasPuertas = (puertas: readonly PuertaCalculada[]): PiezaPuertaPlanCorte[] =>
    puertas.flatMap(({ puerta, codigo, despiece }) =>
        (despiece?.piezas ?? []).map(({ referencia, pieza, longitud, cortes }) => ({
            codigo,
            color: getColorAluminioLabel(puerta.colorAluminio),
            perfil: PERFILES_PUERTA_ALUMINA[referencia].nombre,
            pieza,
            longitud,
            cortes: [cortes[0], cortes[1]],
        })),
    )

// Ordenadas por ventana y hoja: "V2-F1" antes de "V2-M1" y "V10" después de "V9".
function armarListaMaestra(laminas: readonly LaminaPlanCorte[]): PiezaListaMaestra[] {
    return laminas
        .flatMap((lamina) =>
            lamina.piezas.map(({ etiqueta, descripcion, ancho, alto }) => ({
                etiqueta,
                descripcion,
                ancho,
                alto,
                grupo: lamina.grupo,
                lamina: lamina.numero,
            })),
        )
        .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, "es", { numeric: true }))
}

function armarTotales(
    laminasVidrio: readonly LaminaVidrio[],
    laminas: readonly LaminaPlanCorte[],
    perfiles: readonly PerfilPlanCorte[],
): TotalesPlanCorte {
    const metricas = calcularMetricasVidrio(laminasVidrio)

    const laminasPorGrupo = new Map<string | null, { laminas: number; deInventario: number }>()
    for (const lamina of laminas) {
        const actual = laminasPorGrupo.get(lamina.grupo) ?? { laminas: 0, deInventario: 0 }
        laminasPorGrupo.set(lamina.grupo, {
            laminas: actual.laminas + 1,
            deInventario: actual.deInventario + (lamina.deInventario ? 1 : 0),
        })
    }

    const barrasPorColor = new Map<string | null, { barras: number; metros: number }>()
    for (const perfil of perfiles) {
        const actual = barrasPorColor.get(perfil.color) ?? { barras: 0, metros: 0 }
        barrasPorColor.set(perfil.color, {
            barras: actual.barras + perfil.barras.length,
            metros: actual.metros + perfil.metrosUsados,
        })
    }

    return {
        laminasPorGrupo: [...laminasPorGrupo].map(([grupo, valores]) => ({ grupo, ...valores })),
        piezas: metricas.piezas,
        areaNetaM2: metricas.areaNetaM2,
        bordeadoM: metricas.bordeadoM,
        cantos: metricas.cantos,
        mermaPct: metricas.mermaPct,
        barrasPorColor: [...barrasPorColor].map(([color, valores]) => ({ color, ...valores })),
    }
}

export function armarDocumentoPlanCorte({
    proyecto,
    laminas,
    perfiles,
    barrasPuertas = [],
    puertas = [],
    hoy,
}: EntradaDocumentoPlanCorte): DocumentoPlanCorte {
    const laminasPlan = laminas.map(armarLamina)
    const perfilesPlan = armarPerfiles(perfiles, barrasPuertas)
    return {
        proyecto,
        fecha: format(hoy, "PPP", { locale: es }),
        laminas: laminasPlan,
        perfiles: perfilesPlan,
        piezasPuertas: armarPiezasPuertas(puertas),
        listaMaestra: armarListaMaestra(laminasPlan),
        totales: armarTotales(laminas, laminasPlan, perfilesPlan),
    }
}
