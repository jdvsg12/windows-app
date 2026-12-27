// Hojas del Excel de la calculadora. Puro: la página se encarga de generar y descargar el archivo.
import { codigoPuerta, type BarrasPuertaPorColor } from "./calculo/plan-puertas"
import { PUERTA_ALUMINA } from "./catalogo-alumina"
import { armarPerfiles } from "./pdf/plan-corte-modelo"
import {
    getCalibreVidrioLabel,
    getCerraduraLabel,
    getColorAluminioLabel,
    getColorVidrioLabel,
    getRodachinaLabel,
    getTipoVentanaLabel,
    type OptimizacionPerfil,
    type Puerta,
    type Ventana,
} from "./types"

export interface HojaExcel {
    nombre: string
    filas: Record<string, string | number>[]
}

export interface EntradaExcel {
    ventanas: readonly Ventana[]
    puertas: readonly Puerta[]
    optimizacion: Readonly<Record<string, OptimizacionPerfil>>
    barrasPuertas: readonly BarrasPuertaPorColor[]
}

const filaVentana = (v: Ventana, i: number) => ({
    Código: `V${i + 1}`, Nombre: v.nombre, "Ancho (mm)": v.ancho, "Alto (mm)": v.alto,
    Tipo: getTipoVentanaLabel(v.tipoVentana),
    "Color aluminio": v.colorAluminio ? getColorAluminioLabel(v.colorAluminio) : "",
    Cerradura: v.cerradura ? getCerraduraLabel(v.cerradura) : "",
    Rodachina: v.rodachina ? getRodachinaLabel(v.rodachina) : "",
    "Calibre vidrio": v.calibreVidrio ? getCalibreVidrioLabel(v.calibreVidrio) : "",
    "Color vidrio": v.colorVidrio ? getColorVidrioLabel(v.colorVidrio) : "",
    Sandblasting: v.sandblasting ? "Sí" : "No",
})

const filaPuerta = (p: Puerta, i: number) => ({
    Código: codigoPuerta(i), Nombre: p.nombre, "Ancho del vano (mm)": p.ancho, "Alto del vano (mm)": p.alto,
    Tipo: PUERTA_ALUMINA.nombre,
    "Color aluminio": getColorAluminioLabel(p.colorAluminio),
    "Calibre vidrio": getCalibreVidrioLabel(p.calibreVidrio),
    "Color vidrio": getColorVidrioLabel(p.colorVidrio),
    Sandblasting: p.sandblasting ? "Sí" : "No",
})

export function armarHojasExcel({ ventanas, puertas, optimizacion, barrasPuertas }: EntradaExcel): HojaExcel[] {
    const perfiles = armarPerfiles(optimizacion, barrasPuertas).map(({ color, perfil, barras, metrosUsados }) => ({
        Perfil: color ? `${color} · ${perfil}` : perfil, "Barras de 6m": barras.length, "Metros Usados": metrosUsados.toFixed(3),
    }))
    return [
        ...(ventanas.length > 0 ? [{ nombre: "Ventanas", filas: ventanas.map(filaVentana) }] : []),
        ...(puertas.length > 0 ? [{ nombre: "Puertas", filas: puertas.map(filaPuerta) }] : []),
        { nombre: "Resumen Perfiles", filas: perfiles },
    ]
}
